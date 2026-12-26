/** Todo lo que no se ve o controla la terminal. De los espacios, solo queda afuera el común. */
export const INVISIBLE =
  /[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]|(?! )\p{Zs}/gu;

const escapeChar = (char: string) => `\\u{${char.codePointAt(0)!.toString(16)}}`;

/** Para imprimir contenido: no puede mover el cursor, fingir otra línea ni esconder texto. */
export const visible = (text: string) => text.replace(INVISIBLE, escapeChar);
