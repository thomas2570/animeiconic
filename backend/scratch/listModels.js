require('dotenv').config();
const axios = require('axios');

// List available models via REST API
async function listModels() {
  try {
    const { data } = await axios.get(
      'https://generativelanguage.googleapis.com/v1beta/models',
      { params: { key: process.env.GEMINI_API_KEY } }
    );
    console.log('Available generateContent models:');
    const textModels = data.models.filter(m =>
      m.supportedGenerationMethods?.includes('generateContent')
    );
    textModels.forEach(m => {
      console.log(' -', m.name, '|', m.displayName);
    });
  } catch (e) {
    console.error('Error:', e.response?.data || e.message);
  }
}

listModels();
