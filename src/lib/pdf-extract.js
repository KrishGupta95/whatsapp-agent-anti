import { GoogleGenerativeAI } from '@google/generative-ai';

// ponytail: Use Gemini to extract text from PDF instead of pdf-parse dependency
// Gemini handles PDFs natively as inline data — one dependency less
export async function extractTextFromPDF(pdfBuffer) {
  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const pdfBase64 = pdfBuffer.toString('base64');

    const result = await model.generateContent([
      {
        inlineData: {
          mimeType: 'application/pdf',
          data: pdfBase64,
        },
      },
      'Extract ALL text content from this PDF document. Output only the extracted text, preserving the structure (headings, bullet points, tables). Do not add any commentary or interpretation. If the PDF contains only images with no extractable text, respond with exactly: [NO_TEXT]',
    ]);

    const text = result.response.text().trim();

    if (text === '[NO_TEXT]' || text.length < 20) {
      return { text: null, failed: true };
    }

    return { text, failed: false };
  } catch (err) {
    console.error('PDF extraction error:', err);
    return { text: null, failed: true };
  }
}
