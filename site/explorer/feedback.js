/* The feedback form itself is /assets/feedback.js, shared by the three tools. This tells it which school is on screen,
   so the message arrives with the school's URN as well as the page's address. */
window.MDfeedbackUrn = function () { try { const s = dash.data('school'); if (s.status === 'ok' && s.data && s.data[0]) return s.data[0].urn; } catch (e) {} return ''; };
