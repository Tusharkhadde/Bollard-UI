import { notFound } from "next/navigation"

import { catalog, readDemo, readProps } from "@/lib/catalog"
import { SITE_URL } from "@/lib/site"

export const revalidate = 3600

export async function GET(
  _request: Request,
  context: { params: Promise<{ name: string }> },
) {
  const { name } = await context.params
  const item = catalog.find((c) => c.name === name)

  if (!item) {
    notFound()
  }

  const propsDoc = readProps(item.name)
  const demoCode = readDemo(item.name)

  const propsTable =
    propsDoc?.props && propsDoc.props.length > 0
      ? [
          "| Prop | Type | Required | Default | Description |",
          "| :--- | :--- | :--- | :--- | :--- |",
          ...propsDoc.props.map(
            (p) =>
              `| \`${p.name}\` | \`${p.type.replace(/\|/g, "\\|")}\` | ${p.required ? "Yes" : "No"} | ${p.default ? `\`${p.default.replace(/\|/g, "\\|")}\`` : "—"} | ${p.description || "—"} |`,
          ),
        ].join("\n")
      : "Standard HTML attributes and custom callbacks."

  const catchesBlock = item.catches?.length
    ? ["", "## What It Catches", "", ...item.catches.map((line) => `- ${line}`)]
    : []

  const a11yBlock = item.a11y?.length
    ? ["", "## Accessibility", "", ...item.a11y.map((line) => `- ${line}`)]
    : []

  const limitsBlock = item.limits?.length
    ? ["", "## Known Limitations", "", ...item.limits.map((line) => `- ${line}`)]
    : []

  const rulesBlock = item.rules
    ? [
        "",
        "## Rules Verification",
        "",
        item.rules.verified
          ? `- **Verified:** ${item.rules.verified}`
          : "- **Verified:** Not yet verified against a primary source.",
        ...(item.rules.note ? [`- **Note:** ${item.rules.note}`] : []),
        ...(item.rules.sources?.map((s) => `- **Source:** [${s.label}](${s.url})`) ?? []),
      ]
    : []

  const serverBoundary =
    item.server ??
    "Bollard UI components provide accessible, immediate guardrails in the browser. They do not replace server-side validation, database constraints, CSRF protection, or authorization. Always validate submitted data on the server."

  const markdown = [
    `# ${item.title}`,
    "",
    `> ${item.stops ?? item.description}`,
    "",
    `${item.title} is a copy-paste React component from Bollard UI that stops user mistakes in forms and risky actions before submission.`,
    "",
    "## Installation",
    "",
    "```bash",
    `npx shadcn@latest add @bollard/${item.name}`,
    "```",
    "",
    "## Metadata",
    `- **Component:** \`${item.name}\``,
    `- **Tier:** ${item.essential ? "Tier 1 (Essential)" : "Tier 2 (Specialized)"}`,
    `- **Category:** ${item.category}`,
    `- **Mistake prevented:** ${item.stops ?? item.description}`,
    `- **Requirements:** React 19+, Tailwind CSS v4, shadcn CLI`,
    `- **License:** MIT (100% free & open source)`,
    `- **Dependencies:** ${item.dependencies.length > 0 ? item.dependencies.map((d) => `\`${d}\``).join(", ") : "None (zero external dependencies)"}`,
    `- **Documentation URL:** ${SITE_URL}/components/${item.name}`,
    `- **Agent contract URL:** ${SITE_URL}/components/${item.name}.md`,
    ...catchesBlock,
    "",
    "## Props API",
    "",
    propsTable,
    ...a11yBlock,
    ...limitsBlock,
    ...rulesBlock,
    "",
    demoCode
      ? [
          "## Example Usage",
          "",
          "```tsx",
          demoCode.trim(),
          "```",
        ].join("\n")
      : "",
    "",
    "## Security and Server Boundaries",
    serverBoundary,
    "",
    "## Related Components",
    ...catalog
      .filter((c) => c.name !== item.name && c.category === item.category)
      .slice(0, 5)
      .map((c) => `- [${c.title}](${SITE_URL}/components/${c.name}.md): ${c.stops ?? c.description}`),
  ]
    .filter((line) => line !== undefined)
    .join("\n")

  return new Response(markdown, {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
    },
  })
}
