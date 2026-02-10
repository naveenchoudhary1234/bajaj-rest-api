const express = require('express');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const OFFICIAL_EMAIL = process.env.OFFICIAL_EMAIL;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

app.use(express.json());



function generateFibonacci(n) {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error('Fibonacci input must be a non-negative integer');
  }

  if (n === 0) return [0];
  if (n === 1) return [0];

  const fib = [0, 1];
  for (let i = 2; i < n; i++) {
    fib.push(fib[i - 1] + fib[i - 2]);
  }
  return fib;
}

function isPrime(n) {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i++) {
    if (n % i === 0) return false;
  }
  return true;
}

function getPrimes(arr) {
  if (!Array.isArray(arr)) {
    throw new Error('Prime input must be an array');
  }
  return arr.filter(n => Number.isInteger(n) && isPrime(n));
}

function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

function getHCF(arr) {
  if (!Array.isArray(arr) || arr.length === 0) {
    throw new Error('HCF input must be a non-empty array');
  }
  return arr.reduce((a, b) => gcd(Math.abs(a), Math.abs(b)));
}

function getLCM(arr) {
  if (!Array.isArray(arr) || arr.length === 0) {
    throw new Error('LCM input must be a non-empty array');
  }
  const lcmTwo = (a, b) => (a * b) / gcd(a, b);
  return arr.reduce((a, b) => lcmTwo(Math.abs(a), Math.abs(b)));
}



async function queryGroq(question) {
  if (!GROQ_API_KEY) {
    throw new Error('GROQ_API_KEY missing');
  }

  const response = await axios.post(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'user',
          content: `Answer ONLY in ONE WORD. No punctuation. No explanation.\nQuestion: ${question}`
        }
      ],
      temperature: 0,
      max_tokens: 20
    },
    {
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      }
    }
  );

  const text = response.data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('AI returned no response');

  return text.replace(/[^a-zA-Z0-9]/g, '').split(' ')[0];
}



const success = (data) => ({
  is_success: true,
  official_email: OFFICIAL_EMAIL,
  data
});

const failure = (msg) => ({
  is_success: false,
  official_email: OFFICIAL_EMAIL,
  error: msg
});



app.get('/health', (req, res) => {
  res.status(200).json({
    is_success: true,
    official_email: OFFICIAL_EMAIL
  });
});

app.post('/bfhl', async (req, res) => {
  try {
    const body = req.body;

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json(failure('Invalid JSON body'));
    }

    const keys = Object.keys(body);
    const allowed = ['fibonacci', 'prime', 'lcm', 'hcf', 'AI'];

    if (keys.length !== 1 || !allowed.includes(keys[0])) {
      return res.status(400).json(
        failure('Request must contain exactly one valid key')
      );
    }

    let result;
    const key = keys[0];

    if (key === 'fibonacci') result = generateFibonacci(body.fibonacci);
    else if (key === 'prime') result = getPrimes(body.prime);
    else if (key === 'lcm') result = getLCM(body.lcm);
    else if (key === 'hcf') result = getHCF(body.hcf);
    else if (key === 'AI') result = await queryGroq(body.AI);

    return res.status(200).json(success(result));
  } catch (err) {
    const serverError =
      err.message.toLowerCase().includes('ai') ||
      err.message.toLowerCase().includes('groq');

    return res
      .status(serverError ? 500 : 400)
      .json(failure(err.message));
  }
});



app.use((req, res) => {
  res.status(404).json(failure('Endpoint not found'));
});

app.use((err, req, res, next) => {
  res.status(500).json(failure('Internal server error'));
});



app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = app;
