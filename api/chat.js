// This is your Vercel Serverless Function (api/chat.js)
// It is a secure backend that runs in the cloud.

// We need 'node-fetch' because Vercel 
// uses an older version of Node by default.
const fetch = require('node-fetch');

// This is the main function that Vercel will run
export default async function handler(request, response) {
    // 1. Only allow POST requests
    if (request.method !== 'POST') {
        return response.status(405).json({ message: 'Only POST requests are allowed' });
    }

    try {
        // 2. Get the user's message from the request body
        const { history } = request.body;

        // 3. Get your SECRET API key from Vercel's "Environment Variables"
        // This is the *safe* way. The user never sees this.
        const API_KEY = process.env.GEMINI_API_KEY;

        if (!API_KEY) {
            throw new Error('API key is not configured');
        }

        const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${API_KEY}`;
        
        // 4. Format the request for the Gemini API
        // We send the whole chat history so it has "memory"
        const payload = {
            contents: history,
            // Safety settings (optional but recommended)
            safetySettings: [
                { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
                { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
                { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
                { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
            ],
            generationConfig: {
                // We use 0.9 for a more "creative" friend
                temperature: 0.9, 
                topK: 1,
                topP: 1,
                maxOutputTokens: 2048,
            }
        };

        // 5. Call the *real* Gemini API
        const apiResponse = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
        });

        if (!apiResponse.ok) {
            const errorText = await apiResponse.text();
            throw new Error(`API request failed: ${apiResponse.status} ${errorText}`);
        }

        const data = await apiResponse.json();

        // 6. Extract the AI's reply and send it *back* to our app
        const aiText = data.candidates[0].content.parts[0].text;
        
        response.status(200).json({ text: aiText });

    } catch (error) {
        console.error(error);
        response.status(500).json({ message: 'Internal server error', error: error.message });
    }
}