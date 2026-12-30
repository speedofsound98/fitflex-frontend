// The server's reason for refusing an invitation or an answer to one, in the member's language.
const CODES = ['declined', 'already', 'full', 'limit', 'taken', 'gone'];
export const inviteError = (t, code) => t(`running.together.errors.${CODES.includes(code) ? code : 'failed'}`);
