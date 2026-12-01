using System.Collections;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using ManagerServer;
using ManagerServer.Model;
using ManagerServer.Orm;
using ProtoBuf;
using ManagerObject = ManagerServer.Model.Object;

// Build-time decoder only; no ManagerServer source is shipped with MSFactory.
internal static class Program
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = false
    };

    public static int Main(string[] args)
    {
        try
        {
            if (args.Length == 1 && args[0] == "--self-test")
            {
                SelfTest();
                Console.WriteLine("Manager source decoder self-test passed.");
                return 0;
            }

            var input = GetArg(args, "--input");
            var output = GetArg(args, "--output-dir");
            if (string.IsNullOrWhiteSpace(input) || string.IsNullOrWhiteSpace(output))
                throw new ArgumentException("Usage: ManagerSourceDecoder --input <file.manager> --output-dir <directory>");
            if (!File.Exists(input)) throw new FileNotFoundException("Manager database file was not found.", input);

            DecodeDatabase(input, output);
            return 0;
        }
        catch (Exception error)
        {
            Console.Error.WriteLine(error);
            return 1;
        }
    }

    private static string? GetArg(string[] args, string name)
    {
        var index = Array.IndexOf(args, name);
        return index >= 0 && index + 1 < args.Length ? args[index + 1] : null;
    }

    private static void DecodeDatabase(string input, string output)
    {
        Directory.CreateDirectory(output);
        var sourceHash = HashFile(input);
        var objectPath = Path.Combine(output, "objects.jsonl");
        var changePath = Path.Combine(output, "changes.jsonl");
        var imagePath = Path.Combine(output, "images.jsonl");
        var typeCounts = new SortedDictionary<string, int>(StringComparer.Ordinal);
        var decodedObjects = 0;
        var failedObjects = 0;
        var unknownObjects = 0;
        var decodedChanges = 0;
        var failedChanges = 0;
        var imagesCount = 0;
        long imagesBytes = 0;

        using (var database = new SQLiteConnection(input))
        {
            var objects = database.Table<ApplicationData.Object>().ToArray();
            using (var writer = new StreamWriter(objectPath, false, new UTF8Encoding(false)))
            {
                foreach (var row in objects)
                {
                    var record = DecodeObjectRow(row);
                    writer.WriteLine(JsonSerializer.Serialize(record, JsonOptions));
                    var type = Convert.ToString(record["source_type"]) ?? "Unknown";
                    typeCounts[type] = typeCounts.TryGetValue(type, out var count) ? count + 1 : 1;
                    var status = Convert.ToString(record["decode_status"]);
                    if (status == "decoded") decodedObjects++;
                    else if (status == "unknown_type") unknownObjects++;
                    else failedObjects++;
                }
            }

            var changes = database.Table<ApplicationData.Change>().ToArray();
            using (var writer = new StreamWriter(changePath, false, new UTF8Encoding(false)))
            {
                foreach (var change in changes)
                {
                    var record = DecodeChangeRow(change);
                    writer.WriteLine(JsonSerializer.Serialize(record, JsonOptions));
                    if (Convert.ToString(record["decode_status"]) == "decoded") decodedChanges++;
                    else failedChanges++;
                }
            }

            var images = TryReadTable<ApplicationData.Image>(database);
            imagesCount = images.Length;
            using (var writer = new StreamWriter(imagePath, false, new UTF8Encoding(false)))
            {
                foreach (var image in images)
                {
                    var record = DecodeImageRow(image);
                    writer.WriteLine(JsonSerializer.Serialize(record, JsonOptions));
                    imagesBytes += Convert.ToInt64(record["byte_size"]);
                }
            }
        }

        var manifest = new Dictionary<string, object?>
        {
            ["source_file_sha256"] = sourceHash,
            ["source_file_bytes"] = new FileInfo(input).Length,
            ["objects_total"] = typeCounts.Values.Sum(),
            ["objects_decoded"] = decodedObjects,
            ["objects_unknown_type"] = unknownObjects,
            ["objects_decode_errors"] = failedObjects,
            ["object_type_counts"] = typeCounts,
            ["changes_total"] = decodedChanges + failedChanges,
            ["changes_decoded"] = decodedChanges,
            ["changes_partial_or_failed"] = failedChanges,
            ["images_total"] = imagesCount,
            ["images_bytes_total"] = imagesBytes,
            ["decoder"] = "ManagerServer protobuf model reflection",
            ["manager_server_source_commit"] = "9d7dee5a3843bca190356ddfe519cec826f6f7fc"
        };
        File.WriteAllText(
            Path.Combine(output, "manifest.json"),
            JsonSerializer.Serialize(manifest, new JsonSerializerOptions(JsonOptions) { WriteIndented = true }),
            new UTF8Encoding(false));

        Console.WriteLine(JsonSerializer.Serialize(manifest, new JsonSerializerOptions(JsonOptions) { WriteIndented = true }));
    }

    private static T[] TryReadTable<T>(SQLiteConnection database) where T : new()
    {
        try { return database.Table<T>().ToArray(); }
        catch { return []; }
    }

    private static Dictionary<string, object?> DecodeObjectRow(ApplicationData.Object row)
    {
        var bytes = row.Content ?? [];
        var decoded = DecodePayload(row.ContentType, bytes);
        var record = new Dictionary<string, object?>
        {
            ["source_object_key"] = row.Key.ToString(),
            ["source_type_guid"] = row.ContentType.ToString(),
            ["source_type"] = decoded.TypeName,
            ["source_label"] = decoded.Label,
            ["source_code"] = decoded.Code,
            ["source_timestamp"] = row.Timestamp,
            ["source_hash"] = HashBytes(bytes),
            ["raw_payload_base64"] = Convert.ToBase64String(bytes),
            ["payload"] = decoded.Payload,
            ["decode_status"] = decoded.Status,
            ["decode_error"] = decoded.Error
        };
        return record;
    }

    private static Dictionary<string, object?> DecodeChangeRow(ApplicationData.Change row)
    {
        var beforeBytes = row.ContentBefore ?? [];
        var afterBytes = row.ContentAfter ?? [];
        var before = row.ContentTypeBefore == Guid.Empty
            ? new DecodedPayload("Deleted", null, "", "", "decoded", null)
            : DecodePayload(row.ContentTypeBefore, beforeBytes);
        var after = row.ContentTypeAfter == Guid.Empty
            ? new DecodedPayload("Deleted", null, "", "", "decoded", null)
            : DecodePayload(row.ContentTypeAfter, afterBytes);

        var status = before.Status == "decoded" && after.Status == "decoded" ? "decoded" : "partial";
        var errors = new[] { before.Error, after.Error }.Where(x => !string.IsNullOrWhiteSpace(x));
        return new Dictionary<string, object?>
        {
            ["source_change_key"] = row.Key.ToString(),
            ["source_object_key"] = row.Object.ToString(),
            ["source_commit_key"] = row.Commit.ToString(),
            ["source_user"] = row.User,
            ["source_timestamp"] = row.Timestamp,
            ["content_type_before"] = row.ContentTypeBefore == Guid.Empty ? null : row.ContentTypeBefore.ToString(),
            ["content_type_after"] = row.ContentTypeAfter == Guid.Empty ? null : row.ContentTypeAfter.ToString(),
            ["before_payload"] = before.Payload,
            ["after_payload"] = after.Payload,
            ["before_raw_payload_base64"] = Convert.ToBase64String(beforeBytes),
            ["after_raw_payload_base64"] = Convert.ToBase64String(afterBytes),
            ["source_hash"] = HashBytes(beforeBytes.Concat(afterBytes).ToArray()),
            ["decode_status"] = status,
            ["decode_error"] = string.Join("; ", errors)
        };
    }

    private static Dictionary<string, object?> DecodeImageRow(ApplicationData.Image row)
    {
        var bytes = row.Content ?? [];
        return new Dictionary<string, object?>
        {
            ["source_image_key"] = row.Key.ToString(),
            ["content_type"] = string.IsNullOrWhiteSpace(row.ContentType) ? "application/octet-stream" : row.ContentType,
            ["source_timestamp"] = row.Timestamp,
            ["content_sha256"] = HashBytes(bytes),
            ["byte_size"] = bytes.LongLength,
            ["content_base64"] = Convert.ToBase64String(bytes)
        };
    }

    private sealed record DecodedPayload(
        string TypeName,
        object? Payload,
        string Label,
        string Code,
        string Status,
        string? Error);

    private static DecodedPayload DecodePayload(Guid contentType, byte[] bytes)
    {
        var type = ManagerObject.GetTypeByGuid(contentType);
        if (type is null)
            return new DecodedPayload("Unknown", new Dictionary<string, object?>(), "", "", "unknown_type", "No Manager model type is registered for this content type.");

        try
        {
            object instance;
            if (bytes.Length == 0)
                instance = Activator.CreateInstance(type) ?? throw new InvalidOperationException("Could not create empty Manager object.");
            else
            {
                using var stream = new MemoryStream(bytes, writable: false);
                instance = Serializer.NonGeneric.Deserialize(type, stream)
                    ?? throw new InvalidDataException("Protobuf decoder returned an empty object.");
            }

            var payload = ToJsonValue(instance, new HashSet<object>(ReferenceEqualityComparer.Instance), 0);
            var label = GetDisplayLabel(instance, type);
            var code = GetCode(instance, type);
            return new DecodedPayload(type.Name, payload, label, code, "decoded", null);
        }
        catch (Exception error)
        {
            return new DecodedPayload(type.Name, new Dictionary<string, object?>(), "", "", "decode_error",
                error.GetType().Name + ": " + error.Message);
        }
    }

    private static object? ToJsonValue(object? value, HashSet<object> seen, int depth)
    {
        if (value is null) return null;
        if (depth > 20) return "[maximum nesting depth]";
        var type = value.GetType();

        if (value is string or bool or byte or sbyte or short or ushort or int or uint or long or ulong or float or double or decimal)
            return value;
        if (value is Guid guid) return guid.ToString();
        if (value is DateTime dateTime) return dateTime.ToString("O");
        if (value is DateTimeOffset dateTimeOffset) return dateTimeOffset.ToString("O");
        if (value is DateOnly dateOnly) return dateOnly.ToString("O");
        if (value is TimeOnly timeOnly) return timeOnly.ToString("O");
        if (value is TimeSpan timeSpan) return timeSpan.ToString("c");
        if (value is Uri uri) return uri.ToString();
        if (value is byte[] bytes) return Convert.ToBase64String(bytes);
        if (type.IsEnum) return Enum.GetName(type, value) ?? value.ToString();

        if (!type.IsValueType && !seen.Add(value))
            return "[circular reference]";

        if (value is IDictionary dictionary)
        {
            var result = new SortedDictionary<string, object?>(StringComparer.Ordinal);
            foreach (DictionaryEntry entry in dictionary)
                result[Convert.ToString(entry.Key) ?? ""] = ToJsonValue(entry.Value, seen, depth + 1);
            return result;
        }

        if (value is IEnumerable enumerable)
        {
            var result = new List<object?>();
            foreach (var item in enumerable)
                result.Add(ToJsonValue(item, seen, depth + 1));
            return result;
        }

        var members = GetProtoMembers(type);
        var output = new SortedDictionary<string, object?>(StringComparer.Ordinal);
        foreach (var member in members)
        {
            try
            {
                var memberValue = member switch
                {
                    PropertyInfo property when property.GetIndexParameters().Length == 0 && property.GetMethod is not null
                        => property.GetValue(value),
                    FieldInfo field => field.GetValue(value),
                    _ => null
                };
                output[member.Name] = ToJsonValue(memberValue, seen, depth + 1);
            }
            catch (Exception error)
            {
                output[member.Name] = "[read error: " + error.GetType().Name + "]";
            }
        }
        return output;
    }

    private static System.Reflection.MemberInfo[] GetProtoMembers(Type type)
    {
        var members = new List<(int Tag, System.Reflection.MemberInfo Member)>();
        for (var current = type; current is not null && current != typeof(object); current = current.BaseType)
        {
            const BindingFlags flags = BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly;
            foreach (var property in current.GetProperties(flags))
            {
                var attribute = property.GetCustomAttribute<ProtoMemberAttribute>();
                if (attribute is not null && property.GetMethod is not null && property.GetIndexParameters().Length == 0)
                    members.Add((attribute.Tag, property));
            }
            foreach (var field in current.GetFields(flags))
            {
                var attribute = field.GetCustomAttribute<ProtoMemberAttribute>();
                if (attribute is not null)
                    members.Add((attribute.Tag, field));
            }
        }
        return members.OrderBy(x => x.Tag).Select(x => x.Member).ToArray();
    }

    private static string GetDisplayLabel(object instance, Type type)
    {
        try
        {
            if (instance is NamedObject named)
            {
                var name = named.GetName();
                if (!string.IsNullOrWhiteSpace(name)) return name.Trim();
            }
        }
        catch { }

        foreach (var name in new[] { "ItemName", "Name", "Title", "Description", "Reference", "Number" })
        {
            var value = GetMemberValue(instance, type, name);
            if (value is string text && !string.IsNullOrWhiteSpace(text)) return text.Trim();
        }
        return type.Name;
    }

    private static string GetCode(object instance, Type type)
    {
        foreach (var name in new[] { "ItemCode", "Code", "Reference", "Number", "ReferenceNumber" })
        {
            var value = GetMemberValue(instance, type, name);
            if (value is string text && !string.IsNullOrWhiteSpace(text)) return text.Trim();
        }
        return "";
    }

    private static object? GetMemberValue(object instance, Type type, string name)
    {
        for (var current = type; current is not null && current != typeof(object); current = current.BaseType)
        {
            const BindingFlags flags = BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly;
            var property = current.GetProperty(name, flags);
            if (property?.GetMethod is not null) return property.GetValue(instance);
            var field = current.GetField(name, flags);
            if (field is not null) return field.GetValue(instance);
        }
        return null;
    }

    private static string HashBytes(byte[] bytes) => Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();

    private static string HashFile(string path)
    {
        using var stream = File.OpenRead(path);
        return Convert.ToHexString(SHA256.HashData(stream)).ToLowerInvariant();
    }

    private static void SelfTest()
    {
        var path = Path.Combine(Path.GetTempPath(), "manager-decoder-" + Guid.NewGuid().ToString("N") + ".manager");
        try
        {
            var item = new InventoryItem
            {
                Key = Guid.NewGuid(),
                ItemCode = "TEST-ITEM-001",
                ItemName = "اختبار صنف",
                UnitName = "قطعة",
                HasDefaultPurchaseUnitPrice = true,
                DefaultPurchaseUnitPrice = 12.50m,
                HasDefaultSalesUnitPrice = true,
                DefaultSalesUnitPrice = 20.75m
            };

            using (var database = new SQLiteConnection(path))
            using (var transaction = database.BeginTransaction())
            {
                transaction.CreateTable<ApplicationData.Object>();
                transaction.CreateTable<ApplicationData.Change>();
                transaction.CreateTable<ApplicationData.Image>();
                var sourceRow = ApplicationData.Object.From(item);
                transaction.InsertOrReplace(sourceRow);
                transaction.InsertOrReplace(new ApplicationData.Image
                {
                    Key = Guid.NewGuid(),
                    ContentType = "image/png",
                    Content = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A],
                    Timestamp = DateTime.UtcNow.Ticks
                });
                transaction.InsertOrReplace(new ApplicationData.Change
                {
                    Key = Guid.NewGuid(),
                    Object = item.Key,
                    Commit = Guid.NewGuid(),
                    User = "decoder-self-test",
                    Timestamp = DateTime.UtcNow.Ticks,
                    ContentTypeBefore = Guid.Empty,
                    ContentTypeAfter = sourceRow.ContentType,
                    ContentBefore = [],
                    ContentAfter = sourceRow.Content
                });
                transaction.Commit();
            }

            using (var database = new SQLiteConnection(path))
            {
                var rows = database.Table<ApplicationData.Object>().ToArray();
                if (rows.Length != 1) throw new InvalidOperationException("Self-test fixture did not persist one source object.");
                var decoded = DecodeObjectRow(rows[0]);
                var payload = decoded["payload"] as SortedDictionary<string, object?>;
                if (Convert.ToString(decoded["decode_status"]) != "decoded"
                    || Convert.ToString(decoded["source_type"]) != "InventoryItem"
                    || !payload!.ContainsKey("ItemCode")
                    || Convert.ToString(payload["ItemCode"]) != "TEST-ITEM-001"
                    || Convert.ToString(payload["ItemName"]) != "اختبار صنف"
                    || Convert.ToDecimal(payload["DefaultPurchaseUnitPrice"]) != 12.50m
                    || Convert.ToDecimal(payload["DefaultSalesUnitPrice"]) != 20.75m)
                    throw new InvalidOperationException("Self-test did not recover item identity and default prices.");

                var imageRows = database.Table<ApplicationData.Image>().ToArray();
                if (imageRows.Length != 1) throw new InvalidOperationException("Self-test fixture did not persist one Manager image.");
                var image = DecodeImageRow(imageRows[0]);
                var imageBytes = new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };
                if (Convert.ToString(image["content_type"]) != "image/png"
                    || Convert.ToInt64(image["byte_size"]) != 8
                    || Convert.ToString(image["content_base64"]) != "iVBORw0KGgo="
                    || Convert.ToString(image["content_sha256"]) != HashBytes(imageBytes))
                    throw new InvalidOperationException("Self-test did not preserve Manager image bytes and metadata.");

                var changes = database.Table<ApplicationData.Change>().ToArray();
                if (changes.Length != 1) throw new InvalidOperationException("Self-test fixture did not persist one Manager change.");
                var change = DecodeChangeRow(changes[0]);
                var afterPayload = change["after_payload"] as SortedDictionary<string, object?>;
                if (Convert.ToString(change["decode_status"]) != "decoded"
                    || Convert.ToString(afterPayload?["ItemCode"]) != "TEST-ITEM-001")
                    throw new InvalidOperationException("Self-test did not recover the after-state from Manager Changes.");
            }
        }
        finally
        {
            try { File.Delete(path); } catch { }
        }
    }
}
