const BASE_URL = 'https://graph.facebook.com/v21.0';

function getHeaders() {
  return {
    'Authorization': `Bearer ${process.env.META_WHATSAPP_ACCESS_TOKEN}`,
    'Content-Type': 'application/json',
  };
}

function getPhoneNumberId() {
  return process.env.META_WHATSAPP_PHONE_NUMBER_ID;
}

// Send a plain text message
export async function sendTextMessage(to, text) {
  const res = await fetch(`${BASE_URL}/${getPhoneNumberId()}/messages`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body: text },
    }),
  });
  return res.json();
}

// Send an image by URL
export async function sendImageMessage(to, imageUrl, caption = '') {
  const res = await fetch(`${BASE_URL}/${getPhoneNumberId()}/messages`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'image',
      image: { link: imageUrl, caption },
    }),
  });
  return res.json();
}

// Send a document (PDF brochure)
export async function sendDocumentMessage(to, documentUrl, filename, caption = '') {
  const res = await fetch(`${BASE_URL}/${getPhoneNumberId()}/messages`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'document',
      document: { link: documentUrl, filename, caption },
    }),
  });
  return res.json();
}

// Send a video by URL
export async function sendVideoMessage(to, videoUrl, caption = '') {
  const res = await fetch(`${BASE_URL}/${getPhoneNumberId()}/messages`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'video',
      video: { link: videoUrl, caption },
    }),
  });
  return res.json();
}

// Send interactive list message (for property results)
export async function sendListMessage(to, bodyText, buttonText, sections) {
  // sections: [{ title, rows: [{ id, title, description }] }]
  const res = await fetch(`${BASE_URL}/${getPhoneNumberId()}/messages`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'interactive',
      interactive: {
        type: 'list',
        body: { text: bodyText },
        action: {
          button: buttonText,
          sections,
        },
      },
    }),
  });
  return res.json();
}

// Send a template message (for 24h+ re-engagement)
export async function sendTemplateMessage(to, templateName, languageCode = 'en', components = []) {
  const res = await fetch(`${BASE_URL}/${getPhoneNumberId()}/messages`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'template',
      template: {
        name: templateName,
        language: { code: languageCode },
        components,
      },
    }),
  });
  return res.json();
}

// Download media from WhatsApp (for voice notes)
export async function downloadMedia(mediaId) {
  // Step 1: get media URL
  const metaRes = await fetch(`${BASE_URL}/${mediaId}`, {
    headers: { 'Authorization': `Bearer ${process.env.META_WHATSAPP_ACCESS_TOKEN}` },
  });
  const metaData = await metaRes.json();

  // Step 2: download actual file
  const fileRes = await fetch(metaData.url, {
    headers: { 'Authorization': `Bearer ${process.env.META_WHATSAPP_ACCESS_TOKEN}` },
  });
  const buffer = await fileRes.arrayBuffer();
  return { buffer: Buffer.from(buffer), mimeType: metaData.mime_type };
}

// Mark message as read
export async function markAsRead(messageId) {
  await fetch(`${BASE_URL}/${getPhoneNumberId()}/messages`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: messageId,
    }),
  });
}
