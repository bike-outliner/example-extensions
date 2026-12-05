# Text Cleanup

Commands for cleaning up text pasted from PDFs and web pages:

- **Text: Normalize Unicode** applies compatibility normalization (NFKC). Ligatures such as ﬁ become plain letters, and full-width letters, superscript digits and fractions like ½ become their plain forms.
- **Text: Remove Invisible Characters** removes soft hyphens, zero-width spaces, word joiners and byte order marks, and turns no-break spaces into plain spaces. Zero-width joiners stay, because emoji and some scripts need them.
- **Text: Straighten Quotes** turns curly quotes into straight ones.
- **Text: Remove Diacritics** turns "Café" into "Cafe". Only accents used on Latin, Greek and Cyrillic letters are removed; marks other scripts need are kept. Letters such as ø and ł aren't accented forms in Unicode, so they stay.

With a text selection only the selected characters change. With a caret or block selection the text of every selected row changes. Formatting is kept, and each command undoes in one step.
