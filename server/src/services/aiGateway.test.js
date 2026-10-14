/**
 * AI Gateway Verification Test
 * Tests real live calls to Mistral and Groq pools to satisfy Gate 0 criteria.
 */

const { executeTask, generateEmbeddings } = require('./aiGateway');

async function testGateway() {
  console.log('\n🤖 Testing AccreditIQ AI Gateway Key Pools...\n');

  try {
    // 1. Test Mistral Pool M2 (SAR drafting / CO-PO rationale)
    console.log('Testing Mistral Pool M2 (copo_justify)...');
    const m2Res = await executeTask('copo_justify', [
      { role: 'user', content: 'In one brief sentence, explain why understanding Fourier Transforms maps to PO1 (Engineering Knowledge).' }
    ]);
    console.log(`✅ Mistral M2 Response (${m2Res.run.latency_ms}ms):\n   "${m2Res.content.trim()}"`);
    console.log(`   Tokens: ${JSON.stringify(m2Res.run.usage)}\n`);

    // 2. Test Groq Pool G3 (High-volume NLI / Verification)
    console.log('Testing Groq Pool G3 (nli_claim_verify)...');
    const g3Res = await executeTask('nli_claim_verify', [
      { role: 'system', content: 'You are a Natural Language Inference verification engine. Output ENTAILMENT, CONTRADICTION, or NEUTRAL.' },
      { role: 'user', content: 'Premise: 45 out of 60 students were placed in campus recruitments.\nHypothesis: Over 70% of students achieved placement.' }
    ]);
    console.log(`✅ Groq G3 Response (${g3Res.run.latency_ms}ms):\n   "${g3Res.content.trim()}"`);
    console.log(`   Tokens: ${JSON.stringify(g3Res.run.usage)}\n`);

    // 3. Test Mistral Pool M1 (1024-dim Embeddings)
    console.log('Testing Mistral Pool M1 (embed_chunks)...');
    const embeddings = await generateEmbeddings(['Students demonstrate ability to design electronic circuits for DSP.']);
    console.log(`✅ Mistral M1 Embeddings: Generated vector of dimension ${embeddings[0].length}\n`);

    console.log('🎉 ALL AI GATEWAY KEY POOLS VERIFIED SUCCESSFULLY!\n');
    process.exit(0);
  } catch (err) {
    console.error('❌ AI Gateway Test Failed:', err.message);
    process.exit(1);
  }
}

testGateway();
