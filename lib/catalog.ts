import type { Branch, NodeConfig, NodeKind } from './types';

/**
 * Ready-made templates ("catalog") per block kind.
 * Picking one either creates a pre-configured node or re-configures the
 * currently selected node of the same kind.
 */
export interface CatalogItem {
  id: string;
  name: string;
  description: string;
  /** emoji shown on the node + in the picker */
  icon: string;
  color: string;
  kind: NodeKind;
  config: NodeConfig;
  /** condition templates ship their own branch set */
  branches?: Branch[];
}

const VIOLET = '#8b5cf6';
const BLUE = '#3b82f6';
const AMBER = '#f59e0b';
const LIME = '#84cc16';
const CYAN = '#06b6d4';

const YES: Branch = { id: 'b-yes', label: 'True', color: '#10b981' };
const NO: Branch = { id: 'b-no', label: 'False', color: '#f43f5e' };

/* ------------------------------------------------------------------ *
 *  TRIGGERS — event sources that start the workflow
 * ------------------------------------------------------------------ */
export const TRIGGER_CATALOG: CatalogItem[] = [
  {
    id: 't-employee-joined',
    name: 'Employee Joined',
    description: 'Starts when a new employee joins the organization.',
    icon: '👤',
    color: VIOLET,
    kind: 'trigger',
    config: {
      eventType: 'Employee Joined',
      schedule: 'HRIS · POST /hooks/employee-joined',
      payload: '{\n  "employee": { "id": "emp_1024", "name": "Ada Lovelace", "designation": "Senior Engineer" },\n  "department": "Engineering"\n}',
    },
  },
  {
    id: 't-employee-updated',
    name: 'Employee Updated',
    description: 'Starts when an employee record changes.',
    icon: '👤',
    color: VIOLET,
    kind: 'trigger',
    config: {
      eventType: 'Employee Updated',
      schedule: 'HRIS · POST /hooks/employee-updated',
      payload: '{\n  "employee": { "id": "emp_1024" },\n  "changed": ["managerId", "role"]\n}',
    },
  },
  {
    id: 't-role-changed',
    name: 'Role Changed',
    description: 'Starts when an employee moves into a new role.',
    icon: '🛂',
    color: VIOLET,
    kind: 'trigger',
    config: {
      eventType: 'Role Changed',
      schedule: 'HRIS · POST /hooks/role-changed',
      payload: '{\n  "employee": { "id": "emp_1024" },\n  "role": "Senior Engineer"\n}',
    },
  },
  {
    id: 't-department-changed',
    name: 'Department Changed',
    description: 'Starts when an employee changes department.',
    icon: '🏢',
    color: VIOLET,
    kind: 'trigger',
    config: {
      eventType: 'Department Changed',
      schedule: 'HRIS · POST /hooks/department-changed',
      payload: '{\n  "employee": { "id": "emp_1024" },\n  "from": "Sales",\n  "to": "Engineering"\n}',
    },
  },
  {
    id: 't-manager-changed',
    name: 'Manager Changed',
    description: 'Starts when an employee gets a new manager.',
    icon: '👥',
    color: VIOLET,
    kind: 'trigger',
    config: {
      eventType: 'Manager Changed',
      schedule: 'HRIS · POST /hooks/manager-changed',
      payload: '{\n  "employee": { "id": "emp_1024" },\n  "manager": "emp_007"\n}',
    },
  },
  {
    id: 't-promotion',
    name: 'Promotion',
    description: 'Starts when an employee is promoted.',
    icon: '📈',
    color: VIOLET,
    kind: 'trigger',
    config: {
      eventType: 'Promotion',
      schedule: 'HRIS · POST /hooks/promotion',
      payload: '{\n  "employee": { "id": "emp_1024" },\n  "newLevel": "L5"\n}',
    },
  },
  {
    id: 't-skill-updated',
    name: 'Skill Updated',
    description: 'Starts when a skill rating or level changes.',
    icon: '⭐',
    color: VIOLET,
    kind: 'trigger',
    config: {
      eventType: 'Skill Updated',
      schedule: 'HRIS · POST /hooks/skill-updated',
      payload: '{\n  "employee": { "id": "emp_1024" },\n  "skill": "React",\n  "rating": 4\n}',
    },
  },
  {
    id: 't-assessment-completed',
    name: 'Assessment Completed',
    description: 'Starts when an assessment is submitted.',
    icon: '✅',
    color: VIOLET,
    kind: 'trigger',
    config: {
      eventType: 'Assessment Completed',
      schedule: 'LMS · POST /hooks/assessment-completed',
      payload: '{\n  "employee": { "id": "emp_1024" },\n  "assessment": "security-101",\n  "score": 92\n}',
    },
  },
  {
    id: 't-course-completed',
    name: 'Course Completed',
    description: 'Starts when a course is finished.',
    icon: '🎓',
    color: VIOLET,
    kind: 'trigger',
    config: {
      eventType: 'Course Completed',
      schedule: 'LMS · POST /hooks/course-completed',
      payload: '{\n  "employee": { "id": "emp_1024" },\n  "course": "onboarding-basics",\n  "progress": 100\n}',
    },
  },
];

/* ------------------------------------------------------------------ *
 *  ACTIONS — API / service calls
 * ------------------------------------------------------------------ */
export const ACTION_CATALOG: CatalogItem[] = [
  {
    id: 'a-create-employee',
    name: 'Create Employee Record',
    description: 'Creates a new profile in the HRIS.',
    icon: '➕',
    color: BLUE,
    kind: 'action',
    config: {
      method: 'POST',
      url: 'https://api.hris.internal/v1/employees',
      payload: '{\n  "name": {{employee.name}},\n  "department": {{department}}\n}',
      retries: true,
    },
  },
  {
    id: 'a-update-employee',
    name: 'Update Employee',
    description: 'Patches fields on an employee record.',
    icon: '✏️',
    color: BLUE,
    kind: 'action',
    config: {
      method: 'PATCH',
      url: 'https://api.hris.internal/v1/employees/{{employee.id}}',
      payload: '{\n  "roleId": {{role.id}}\n}',
      retries: true,
    },
  },
  {
    id: 'a-assign-onboarding',
    name: 'Assign Onboarding Tasks',
    description: 'Creates the onboarding checklist for the hire.',
    icon: '📋',
    color: BLUE,
    kind: 'action',
    config: {
      method: 'POST',
      url: 'https://api.hris.internal/v1/onboarding/tasks',
      payload: '{\n  "employeeId": {{employee.id}},\n  "template": "default"\n}',
      retries: true,
    },
  },
  {
    id: 'a-role-request',
    name: 'Create Role Request',
    description: 'Opens a requisition for the open role.',
    icon: '🧾',
    color: BLUE,
    kind: 'action',
    config: {
      method: 'POST',
      url: 'https://api.hris.internal/v1/role-requests',
      payload: '{\n  "department": {{department}},\n  "headcount": 1\n}',
      retries: false,
    },
  },
  {
    id: 'a-learning-path',
    name: 'Add to Learning Path',
    description: 'Enrols the employee on a course track.',
    icon: '📚',
    color: BLUE,
    kind: 'action',
    config: {
      method: 'POST',
      url: 'https://api.lms.internal/v1/enrolments',
      payload: '{\n  "employeeId": {{employee.id}},\n  "path": "engineering-core"\n}',
      retries: true,
    },
  },
  {
    id: 'a-performance-report',
    name: 'Generate Performance Report',
    description: 'Compiles a review report for the cycle.',
    icon: '📊',
    color: BLUE,
    kind: 'action',
    config: {
      method: 'POST',
      url: 'https://api.hris.internal/v1/reports/performance',
      payload: '{\n  "employeeId": {{employee.id}},\n  "period": "H1"\n}',
      retries: false,
    },
  },
  {
    id: 'a-archive-employee',
    name: 'Archive Employee',
    description: 'Off-boards and archives the record.',
    icon: '🗄️',
    color: '#f43f5e',
    kind: 'action',
    config: {
      method: 'PATCH',
      url: 'https://api.hris.internal/v1/employees/{{employee.id}}/archive',
      payload: '{\n  "reason": "offboarding"\n}',
      retries: false,
    },
  },
  {
    id: 'a-hris-webhook',
    name: 'Call HRIS Webhook',
    description: 'Sends the payload to an external system.',
    icon: '🔗',
    color: CYAN,
    kind: 'action',
    config: {
      method: 'POST',
      url: 'https://hooks.example.com/hr/events',
      payload: '{\n  "event": "{{trigger.eventType}}",\n  "employee": {{employee.id}}\n}',
      retries: true,
    },
  },
];

/* ------------------------------------------------------------------ *
 *  CONDITIONS — ready-made branch logic
 * ------------------------------------------------------------------ */
export const CONDITION_CATALOG: CatalogItem[] = [
  {
    id: 'c-department',
    name: 'Department is Engineering?',
    description: 'Routes Engineering employees down a separate path.',
    icon: '🏢',
    color: AMBER,
    kind: 'condition',
    branches: [YES, NO],
    config: { combine: 'AND', clauses: [{ id: 'cl_dep', field: 'department', operator: '==', value: 'Engineering' }], field: 'department', operator: '==', value: 'Engineering' },
  },
  {
    id: 'c-role-manager',
    name: 'Role is Manager?',
    description: 'True when the role title contains "Manager".',
    icon: '👥',
    color: AMBER,
    kind: 'condition',
    branches: [YES, NO],
    config: { combine: 'AND', clauses: [{ id: 'cl_role', field: 'role', operator: 'contains', value: 'Manager' }], field: 'role', operator: 'contains', value: 'Manager' },
  },
  {
    id: 'c-tenure',
    name: 'Tenure over 2 years?',
    description: 'Splits long-standing employees from new hires.',
    icon: '📅',
    color: AMBER,
    kind: 'condition',
    branches: [YES, NO],
    config: { combine: 'AND', clauses: [{ id: 'cl_ten', field: 'tenureYears', operator: '>=', value: '2' }, { id: 'cl_ten2', field: 'department', operator: '!=', value: 'Contract' }], field: 'tenureYears', operator: '>=', value: '2' },
  },
  {
    id: 'c-skill-rating',
    name: 'Skill rating ≥ 4?',
    description: 'Checks the latest skill rating of the employee.',
    icon: '⭐',
    color: AMBER,
    kind: 'condition',
    branches: [YES, NO],
    config: { combine: 'AND', clauses: [{ id: 'cl_skill', field: 'skill.rating', operator: '>=', value: '4' }], field: 'skill.rating', operator: '>=', value: '4' },
  },
  {
    id: 'c-assessment-score',
    name: 'Assessment score ≥ 80?',
    description: 'Pass / fail gate for a submitted assessment.',
    icon: '✅',
    color: AMBER,
    kind: 'condition',
    branches: [YES, NO],
    config: { combine: 'AND', clauses: [{ id: 'cl_ass', field: 'assessment.score', operator: '>=', value: '80' }, { id: 'cl_ass2', field: 'assessment.score', operator: '<=', value: '100' }], field: 'assessment.score', operator: '>=', value: '80' },
  },
  {
    id: 'c-new-hire',
    name: 'Is a new hire?',
    description: 'True for employees in their first 30 days.',
    icon: '🆕',
    color: AMBER,
    kind: 'condition',
    branches: [YES, NO],
    config: { combine: 'AND', clauses: [{ id: 'cl_new', field: 'employee.isNewHire', operator: 'isTrue', value: '' }], field: 'employee.isNewHire', operator: 'isTrue', value: '' },
  },
];

/* ------------------------------------------------------------------ *
 *  NOTIFICATIONS
 * ------------------------------------------------------------------ */
export const NOTIFY_CATALOG: CatalogItem[] = [
  {
    id: 'n-slack-hr',
    name: 'Slack the HR channel',
    description: 'Posts an update to #hr-announcements.',
    icon: '💬',
    color: LIME,
    kind: 'notify',
    config: {
      channel: 'Slack',
      recipient: '#hr-announcements',
      message: '🔔 {{employee.name}} — {{trigger.eventType}}',
    },
  },
  {
    id: 'n-email-manager',
    name: 'Email the manager',
    description: 'Sends a summary to the direct manager.',
    icon: '✉️',
    color: LIME,
    kind: 'notify',
    config: {
      channel: 'Email',
      recipient: '{{employee.managerEmail}}',
      message: 'Update for {{employee.name}} ({{trigger.eventType}})',
    },
  },
  {
    id: 'n-sms-employee',
    name: 'SMS the employee',
    description: 'Texts a short notification to the employee.',
    icon: '📱',
    color: LIME,
    kind: 'notify',
    config: {
      channel: 'SMS',
      recipient: '{{employee.phone}}',
      message: 'Your profile was updated — check the portal.',
    },
  },
];

/* ------------------------------------------------------------------ *
 *  DELAYS & TRANSFORMS (small catalogs)
 * ------------------------------------------------------------------ */
export const DELAY_CATALOG: CatalogItem[] = [
  {
    id: 'd-5min',
    name: 'Wait 5 minutes',
    description: 'Short cool-down before the next step.',
    icon: '⏱',
    color: CYAN,
    kind: 'delay',
    config: { duration: 5, unit: 'minutes' },
  },
  {
    id: 'd-1day',
    name: 'Wait 1 day',
    description: 'Continue the flow on the next business day.',
    icon: '🗓',
    color: CYAN,
    kind: 'delay',
    config: { duration: 1, unit: 'hours' },
  },
  {
    id: 'd-1week',
    name: 'Wait 1 week',
    description: 'Follow-up window (e.g. 7-day check-in).',
    icon: '📆',
    color: CYAN,
    kind: 'delay',
    config: { duration: 7, unit: 'hours' },
  },
];

export const CATALOG: Partial<Record<NodeKind, CatalogItem[]>> = {
  trigger: TRIGGER_CATALOG,
  action: ACTION_CATALOG,
  condition: CONDITION_CATALOG,
  notify: NOTIFY_CATALOG,
  delay: DELAY_CATALOG,
};

export function catalogFor(kind: NodeKind): CatalogItem[] {
  return CATALOG[kind] ?? [];
}
