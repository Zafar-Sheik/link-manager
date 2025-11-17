// constants/LinkConstants.ts
export const LinkPlatforms = {
  GITHUB: "github",
  VERCEL: "vercel",
  OTHER: "other",
} as const;

export type LinkPlatform = (typeof LinkPlatforms)[keyof typeof LinkPlatforms];
