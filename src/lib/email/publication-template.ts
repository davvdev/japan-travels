type PublicationTemplateInput = {
  postTitle: string;
  storyUrl: string;
  unsubscribeUrl: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;',
    };
    return entities[character];
  });
}

export function buildPublicationEmail(input: PublicationTemplateInput) {
  return {
    subject: `New on Life in Japan: ${input.postTitle.replace(/[\r\n]/g, ' ')}`,
    text: [
      `A new journal entry is waiting on Life in Japan: ${input.postTitle}`,
      '',
      `Read it: ${input.storyUrl}`,
      '',
      `Stop story and poll emails without losing site access: ${input.unsubscribeUrl}`,
    ].join('\n'),
    html: notificationHtml({
      title: input.postTitle,
      description: 'A new journal entry has been published.',
      button: 'Read entry',
      subscriptionLabel: 'journal updates',
      url: input.storyUrl,
      unsubscribeUrl: input.unsubscribeUrl,
    }),
  };
}

export function buildPollEmail(input: {
  question: string;
  pollUrl: string;
  unsubscribeUrl: string;
}) {
  return {
    subject: `New poll on Life in Japan: ${input.question.replace(/[\r\n]/g, ' ')}`,
    text: [
      `A new destination poll is open: ${input.question}`,
      '',
      `View and vote: ${input.pollUrl}`,
      '',
      `Stop story and poll emails without losing site access: ${input.unsubscribeUrl}`,
    ].join('\n'),
    html: notificationHtml({
      title: input.question,
      description: 'Have your say on the next destination.',
      button: 'View poll',
      subscriptionLabel: 'destination poll updates',
      url: input.pollUrl,
      unsubscribeUrl: input.unsubscribeUrl,
    }),
  };
}

function notificationHtml(input: {
  title: string;
  description: string;
  button: string;
  subscriptionLabel: string;
  url: string;
  unsubscribeUrl: string;
}) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(input.title)} — Life in Japan</title>
  </head>
  <body style="margin:0;padding:24px 12px;background-color:#0b0c0e;font-family:Arial,'Helvetica Neue',sans-serif;color:#f0f0ed">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background-color:#191b1e;border:1px solid #3b3e42">
        <tr><td style="padding:32px 24px">
          <p style="margin:0 0 24px;color:#f0f0ed;font-size:28px;line-height:1.2;font-weight:700;letter-spacing:1px">LIFE IN JAPAN</p>
          <h1 style="margin:0 0 16px;color:#f0f0ed;font-size:20px;line-height:1.4;overflow-wrap:anywhere">${escapeHtml(input.title)}</h1>
          <p style="margin:0 0 28px;color:#d2d3d4;font-size:15px;line-height:1.7">${escapeHtml(input.description)}</p>
          <table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#d6d4cd">
            <a href="${escapeHtml(input.url)}" style="display:inline-block;padding:14px 24px;border:1px solid #d6d4cd;color:#101113;background-color:#d6d4cd;font-size:14px;line-height:20px;font-weight:600;text-decoration:none">${escapeHtml(input.button)}</a>
          </td></tr></table>
          <p style="margin:28px 0 0;color:#adafb2;font-size:12px;line-height:1.7">You're receiving ${escapeHtml(input.subscriptionLabel)}.
            <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:#d6d4cd;text-decoration:underline">Unsubscribe</a> at any time without losing website access.
          </p>
        </td></tr>
      </table>
    </td></tr></table>
  </body>
</html>`;
}
