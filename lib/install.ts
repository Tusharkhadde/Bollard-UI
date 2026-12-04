export const installCommand = (name: string) => `npx shadcn@latest add @bollard/${name}`

export const installAllCommand = (names: string[]) => `npx shadcn@latest add ${names.map((name) => `@bollard/${name}`).join(" ")}`
