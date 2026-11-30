#!/usr/bin/env bash
# يدفع إصلاح محرر الفترة إلى فرع إعادة بناء الواجهة على GitHub.
#
#   GITHUB_TOKEN=ghp_xxxxx bash ادفع.sh
#
# التوكن: Fine-grained PAT، صلاحية Contents: Read and write،
#         على مستودع Mahmoudmongy/MSFactory.
set -euo pipefail

: "${GITHUB_TOKEN:?لازم تمرر GITHUB_TOKEN}"

REPO="Mahmoudmongy/MSFactory"
TARGET="feature/msfactory-ui-rebuild-20261126"
SOURCE="d8121f3"
URL="https://x-access-token:${GITHUB_TOKEN}@github.com/${REPO}.git"

cd /workspace/project

echo "[1/5] فحص التوكن..."
curl -sf -o /dev/null --max-time 20 \
  -H "Authorization: Bearer ${GITHUB_TOKEN}" https://api.github.com/user \
  || { echo "✗ التوكن مرفوض. تأكد إنه سليم ومعه Contents: write"; exit 1; }
echo "    ✓ صالح"

echo "[2/5] جلب الفرع..."
git fetch "$URL" "$TARGET" --quiet

echo "[3/5] التحقق أن الدمج fast-forward..."
git merge-base --is-ancestor FETCH_HEAD "$SOURCE" \
  || { echo "✗ توقف: الدمج لم يبقَ fast-forward. راجع:";
       echo "  git log --oneline FETCH_HEAD..${SOURCE}"; exit 1; }
echo "    ✓ مؤكد"

echo "[4/5] الدفع..."
git push "$URL" "${SOURCE}:refs/heads/${TARGET}"

echo "[5/5] التحقق من الريموت..."
git fetch "$URL" "$TARGET" --quiet
REMOTE=$(git rev-parse FETCH_HEAD)
[ "$REMOTE" = "$(git rev-parse "$SOURCE")" ] \
  && echo "    ✓ نجح — رأس ${TARGET}: ${REMOTE}" \
  || { echo "    ✗ الريموت ${REMOTE} ≠ ${SOURCE}"; exit 1; }

echo
echo "راقب النشر: https://github.com/${REPO}/actions/workflows/deploy-preview.yml"
