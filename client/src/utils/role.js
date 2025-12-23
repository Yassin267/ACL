export const Roles = {
  STUDENT:'student', STAFF:'staff', TA:'ta', PROFESSOR:'professor',
  VENDOR:'vendor', EVENT_OFFICE:'events_office', ADMIN:'admin'
};
export const Academic = new Set([Roles.STUDENT, Roles.STAFF, Roles.TA, Roles.PROFESSOR]);
