#!/usr/bin/env bash
# scan_corrupt.sh - recursively scan a directory for broken/corrupt files.
# Usage: ./scan_corrupt.sh [directory]   (default: current directory)
# Output: list on screen + corrupt_report.txt in the scanned directory.
# Uses whichever validators are installed; falls back gracefully.

DIR="${1:-.}"
REPORT="$DIR/corrupt_report.txt"
: > "$REPORT"

have() { command -v "$1" >/dev/null 2>&1; }

total=0; bad=0; skipped=0

report() {  # $1=file  $2=reason
  bad=$((bad+1))
  printf 'CORRUPT: %s  [%s]\n' "$1" "$2" | tee -a "$REPORT"
}

check_file() {
  local f="$1" ext
  ext="${f##*.}"; ext="${ext,,}"

  # Broken symlink
  if [[ -L "$f" && ! -e "$f" ]]; then report "$f" "broken symlink"; return; fi
  # Unreadable
  if [[ ! -r "$f" ]]; then report "$f" "not readable"; return; fi
  # Empty file
  if [[ ! -s "$f" ]]; then report "$f" "zero bytes"; return; fi
  # Raw read test (catches I/O errors)
  if ! dd if="$f" of=/dev/null bs=1M 2>/dev/null; then report "$f" "read/I-O error"; return; fi

  case "$ext" in
    zip|docx|xlsx|pptx|odt|ods|odp|jar|apk|epub)
      have unzip && { unzip -tqq "$f" >/dev/null 2>&1 || report "$f" "bad zip archive"; } || skipped=$((skipped+1)) ;;
    gz|tgz)
      have gzip && { gzip -t "$f" 2>/dev/null || report "$f" "bad gzip"; } || skipped=$((skipped+1)) ;;
    bz2)
      have bzip2 && { bzip2 -t "$f" 2>/dev/null || report "$f" "bad bzip2"; } || skipped=$((skipped+1)) ;;
    xz)
      have xz && { xz -t "$f" 2>/dev/null || report "$f" "bad xz"; } || skipped=$((skipped+1)) ;;
    7z)
      have 7z && { 7z t "$f" >/dev/null 2>&1 || report "$f" "bad 7z"; } || skipped=$((skipped+1)) ;;
    rar)
      have unrar && { unrar t -inul "$f" >/dev/null 2>&1 || report "$f" "bad rar"; } || skipped=$((skipped+1)) ;;
    tar)
      have tar && { tar -tf "$f" >/dev/null 2>&1 || report "$f" "bad tar"; } || skipped=$((skipped+1)) ;;
    pdf)
      if have pdfinfo; then pdfinfo "$f" >/dev/null 2>&1 || report "$f" "bad PDF"
      elif have qpdf; then qpdf --check "$f" >/dev/null 2>&1 || report "$f" "bad PDF"
      else head -c 5 "$f" | grep -q '%PDF-' || report "$f" "missing PDF header"; fi ;;
    jpg|jpeg)
      if have jpeginfo; then jpeginfo -c "$f" >/dev/null 2>&1 || report "$f" "bad JPEG"
      elif have identify; then identify "$f" >/dev/null 2>&1 || report "$f" "bad JPEG"
      else skipped=$((skipped+1)); fi ;;
    png)
      if have pngcheck; then pngcheck -q "$f" >/dev/null 2>&1 || report "$f" "bad PNG"
      elif have identify; then identify "$f" >/dev/null 2>&1 || report "$f" "bad PNG"
      else skipped=$((skipped+1)); fi ;;
    gif|bmp|tif|tiff|webp)
      have identify && { identify "$f" >/dev/null 2>&1 || report "$f" "bad image"; } || skipped=$((skipped+1)) ;;
    mp3|wav|flac|ogg|m4a|aac|mp4|mkv|avi|mov|webm|wmv|flv)
      have ffmpeg && { ffmpeg -v error -i "$f" -f null - 2>&1 | grep -q . && report "$f" "bad/corrupt media"; } \
        || { have ffprobe && { ffprobe -v error "$f" >/dev/null 2>&1 || report "$f" "bad media"; }; } \
        || skipped=$((skipped+1)) ;;
    json)
      if have jq; then jq empty "$f" >/dev/null 2>&1 || report "$f" "invalid JSON"
      elif have python3; then python3 -m json.tool "$f" >/dev/null 2>&1 || report "$f" "invalid JSON"
      else skipped=$((skipped+1)); fi ;;
    xml|html|xhtml|svg)
      have xmllint && { xmllint --noout "$f" >/dev/null 2>&1 || report "$f" "malformed XML"; } || skipped=$((skipped+1)) ;;
    sqlite|sqlite3|db)
      have sqlite3 && { [[ "$(sqlite3 "$f" 'PRAGMA integrity_check;' 2>&1)" == "ok" ]] || report "$f" "bad SQLite DB"; } || skipped=$((skipped+1)) ;;
    *)
      skipped=$((skipped+1)) ;;  # unknown type: only generic checks applied
  esac
}

echo "Scanning: $(cd "$DIR" && pwd)"
while IFS= read -r -d '' f; do
  [[ "$f" == "$REPORT" ]] && continue
  total=$((total+1))
  check_file "$f"
done < <(find "$DIR" \( -type f -o -type l \) -print0)

echo "------------------------------------------"
echo "Scanned: $total | Corrupt: $bad | Type-specific check unavailable: $skipped"
echo "Report: $REPORT"
[[ $bad -eq 0 ]] && rm -f "$REPORT"
exit $(( bad > 0 ))