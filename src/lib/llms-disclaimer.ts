/** 非官方聲明（英文版），插在 llms.txt 開頭的站點描述之後。 */
export const UNOFFICIAL_DISCLAIMER =
  'This is an unofficial community site. It is not affiliated with, endorsed by, or sponsored by Tailscale Inc. "Tailscale" is a trademark of Tailscale Inc.';

/**
 * 傳給 route factory `body` option 的轉換函式：在 H1 後的第一段（站點描述）之後
 * 插入聲明。ETag 以回傳的文字計算，用戶端 304 比對的是實際送出的內容。
 */
export function insertDisclaimer(text: string): string {
  // 第一個空行分開 H1 與描述，第二個空行是描述段落的結尾
  const afterTitle = text.indexOf("\n\n");
  const afterDescription =
    afterTitle === -1 ? -1 : text.indexOf("\n\n", afterTitle + 2);
  return afterDescription === -1
    ? `${text.trimEnd()}\n\n${UNOFFICIAL_DISCLAIMER}\n`
    : `${text.slice(0, afterDescription)}\n\n${UNOFFICIAL_DISCLAIMER}${text.slice(afterDescription)}`;
}
