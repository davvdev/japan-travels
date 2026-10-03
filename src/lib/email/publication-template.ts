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
    subject: `New on David Abroad: ${input.postTitle.replace(/[\r\n]/g, ' ')}`,
    text: [
      `A new travel story is waiting on David Abroad: ${input.postTitle}`,
      '',
      `Read it: ${input.storyUrl}`,
      '',
      `Stop story and poll emails without losing site access: ${input.unsubscribeUrl}`,
    ].join('\n'),
    html: notificationHtml({
      title: input.postTitle,
      eyebrow: 'NEW STORY',
      description: 'David has published a new private travel story.',
      button: 'READ STORY →',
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
    subject: `New poll on David Abroad: ${input.question.replace(/[\r\n]/g, ' ')}`,
    text: [
      `David has opened a new destination poll: ${input.question}`,
      '',
      `View and vote: ${input.pollUrl}`,
      '',
      `Stop story and poll emails without losing site access: ${input.unsubscribeUrl}`,
    ].join('\n'),
    html: notificationHtml({
      title: input.question,
      eyebrow: 'NEW DESTINATION POLL',
      description: 'Have your say on where David travels next.',
      button: 'VIEW POLL →',
      url: input.pollUrl,
      unsubscribeUrl: input.unsubscribeUrl,
    }),
  };
}

function notificationHtml(input: {
  title: string;
  eyebrow: string;
  description: string;
  button: string;
  url: string;
  unsubscribeUrl: string;
}) {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px 12px;background-color:#151515;font-family:Arial,sans-serif">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background-color:#202020;border:1px solid #393939">
        <tr><td style="padding:32px 28px;border-top:4px solid #b92330">
          <p style="margin:0 0 24px;color:#ed626d;font-size:12px;font-weight:bold;letter-spacing:2px">${escapeHtml(input.eyebrow)}</p>
          <p style="margin:0 0 20px;color:#f4f0e8;font-size:24px;font-weight:bold">DAVID ABROAD</p>
          <h1 style="margin:0 0 16px;color:#f4f0e8;font-size:20px;line-height:1.4">${escapeHtml(input.title)}</h1>
          <p style="margin:0 0 24px;color:#d2cec7;font-size:15px;line-height:1.7">${escapeHtml(input.description)}</p>
          <table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#b92330" style="border-radius:3px">
            <a href="${escapeHtml(input.url)}" style="display:inline-block;padding:14px 24px;border:1px solid #d74450;border-radius:3px;color:#ffffff;font-size:14px;font-weight:bold;letter-spacing:1px;text-decoration:none">${escapeHtml(input.button)}</a>
          </td></tr></table>
          <p style="margin:24px 0 0;color:#aaa69f;font-size:12px;line-height:1.7">Sent because you opted into story and poll updates.
            <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:#ed626d">Unsubscribe</a> at any time without losing website access.
          </p>
        </td></tr>
        <tr><td style="padding:16px 28px;border-top:1px solid #393939;color:#aaa69f;font-size:11px;letter-spacing:1px">PRIVATE BY INVITATION</td></tr>
      </table>
    </td></tr></table>
  </body>
</html>`;
}
