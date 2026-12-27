export const isCi = ({ CI }: Record<string, string | undefined>) =>
  CI !== undefined && !["", "0", "false"].includes(CI);
