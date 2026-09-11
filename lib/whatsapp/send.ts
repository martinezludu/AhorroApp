/**
 * Envía un mensaje de texto por WhatsApp usando la Meta Cloud API (Graph API).
 * Requiere WHATSAPP_TOKEN y WHATSAPP_PHONE_NUMBER_ID.
 */
export async function sendWhatsAppMessage(to: string, body: string): Promise<void> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID!
  const token = process.env.WHATSAPP_TOKEN!

  const res = await fetch(
    `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to, // número en formato internacional sin '+', ej: 5491122334455
        type: 'text',
        text: { preview_url: false, body },
      }),
    },
  )

  if (!res.ok) {
    const err = await res.text()
    console.error('WhatsApp send error', res.status, err)
  }
}
