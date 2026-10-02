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
  const title = escapeHtml(input.postTitle);
  const storyUrl = escapeHtml(input.storyUrl);
  const unsubscribeUrl = escapeHtml(input.unsubscribeUrl);

  return {
    subject: `New on David Abroad: ${input.postTitle}`,
    text: [
      `A new travel story is waiting on David Abroad: ${input.postTitle}`,
      '',
      `Read it: ${input.storyUrl}`,
      '',
      `Stop new-story emails without losing site access: ${input.unsubscribeUrl}`,
    ].join('\n'),
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#d8d3bd;color:#2b2c27;font-family:Arial,sans-serif">
    <div style="max-width:620px;margin:0 auto;padding:48px 24px">
      <p style="margin:0 0 32px;font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#5f5e54">DAVID ABROAD / どこ</p>
      <div style="border:1px solid rgba(43,44,39,.35);padding:40px;background:#e1dcc8">
        <p style="margin:0 0 18px;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#5f5e54">New field record</p>
        <h1 style="margin:0 0 24px;font-family:Georgia,serif;font-size:36px;font-weight:400;line-height:1.12">${title}</h1>
        <p style="margin:0 0 30px;line-height:1.7;color:#5f5e54">David has published a new private travel story.</p>
        <a href="${storyUrl}" style="display:inline-block;padding:14px 20px;background:#2b2c27;color:#e1dcc8;text-decoration:none;font-size:12px;letter-spacing:.1em;text-transform:uppercase">Read the story</a>
      </div>
      <p style="margin:28px 0 0;font-size:12px;line-height:1.7;color:#5f5e54">This was sent because you opted into David Abroad updates. <a href="${unsubscribeUrl}" style="color:#2b2c27">Unsubscribe from new-story email</a>. Your private journal access will stay active.</p>
    </div>
  </body>
</html>`,
  };
}
