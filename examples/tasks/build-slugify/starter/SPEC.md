# slugify(text) → string

Turns a title into a URL slug.

1. Lowercase the result.
2. Remove accents from letters: "Café" becomes "cafe".
3. Every run of characters that are not a–z or 0–9 becomes one dash.
4. No dash at the start or the end.
5. At most 60 characters. When cutting, cut at a dash so no word is split, and leave no dash at the end. A single word longer than 60 characters is cut at 60.
6. When nothing is left, return "untitled".
7. A value that is not a string throws a TypeError.

Examples:
- "Hello, World!" → "hello-world"
- "  Crème brûlée  " → "creme-brulee"
- "!!!" → "untitled"
