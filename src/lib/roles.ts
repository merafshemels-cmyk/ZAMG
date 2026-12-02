export const ROLES = ['farmer', 'manager', 'owner'] as const

export type Role = (typeof ROLES)[number]

export const roleLabels: Record<Role, string> = {
  farmer: 'Farmer',
  manager: 'Manager',
  owner: 'Owner',
}

export const roleDescriptions: Record<Role, string> = {
  farmer: 'Records daily farm activity and submits reports.',
  manager: 'Reviews submitted reports and approves or rejects them.',
  owner: 'Views approved farm information and manages the farm.',
}

export function isRole(value: unknown): value is Role {
  return (
    typeof value === 'string' &&
    (value === 'farmer' || value === 'manager' || value === 'owner')
  )
}
