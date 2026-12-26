import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'

const reportPath = process.argv[2] ?? 'audit-report.json'
const issueBodyPath = process.argv[3] ?? 'security-issue.md'

const report = JSON.parse(readFileSync(reportPath, 'utf8'))
const counts = report.metadata?.vulnerabilities ?? {}
const vulnerabilities = report.vulnerabilities ?? {}

const severityOrder = ['critical', 'high', 'moderate', 'low', 'info']
const total = severityOrder.reduce((sum, severity) => sum + (counts[severity] ?? 0), 0)

const lines = ['## npm security audit', '']

if (total === 0) {
  lines.push('No vulnerabilities were found.')
} else {
  const breakdown = severityOrder
    .filter((severity) => counts[severity])
    .map((severity) => `${counts[severity]} ${severity}`)
    .join(', ')

  lines.push(`Found **${total}** vulnerable package(s): ${breakdown}.`, '')
  lines.push('| Package | Severity | Vulnerable range | Direct | Advisories |')
  lines.push('| --- | --- | --- | --- | --- |')

  for (const [name, vulnerability] of Object.entries(vulnerabilities)) {
    const advisories = [...(vulnerability.via ?? [])]
      .filter((entry) => typeof entry === 'object')
      .map((entry) => `[${entry.title}](${entry.url})`)

    const links = [...new Set(advisories)]
    const advisoryCell =
      links.length > 0
        ? links.join('<br>')
        : (vulnerability.via ?? [])
            .filter((entry) => typeof entry === 'string')
            .map((entry) => `\`${entry}\``)
            .join(', ') || '—'

    lines.push(
      `| \`${name}\` | ${vulnerability.severity} | \`${vulnerability.range ?? '?'}\` | ${
        vulnerability.isDirect ? 'yes' : 'no'
      } | ${advisoryCell} |`,
    )
  }

  lines.push('')
  lines.push('Resolve remaining entries by upgrading the affected package or waiting for an upstream fix.')
}

const markdown = `${lines.join('\n')}\n`
writeFileSync(issueBodyPath, markdown)

if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`)
}

console.log(markdown)
