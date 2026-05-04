document.addEventListener('DOMContentLoaded', () => {
  try {
    const btn = document.getElementById('summarizeBtn');
    if (!btn) {
      console.error("Buton bulunamadı!");
      return;
    }

    btn.addEventListener('click', async () => {
      try {
        const apiKey = (typeof ENV !== 'undefined' && ENV.GEMINI_API_KEY) ? ENV.GEMINI_API_KEY : '';

        if (!apiKey || apiKey === "BURAYA_API_ANAHTARINIZI_YAZIN") {
          showError('Lütfen önce env.js dosyasına Gemini API Anahtarınızı yazın.');
          return;
        }

        const jobPrompt = document.getElementById('jobDescription').value.trim();
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        if (tab.url && tab.url.includes("linkedin.com/")) {
          showLoading();

          chrome.scripting.executeScript({
            target: { tabId: tab.id },
            function: getPageText,
          }, async (injectionResults) => {
            if (chrome.runtime.lastError) {
              showError(`Hata: ${chrome.runtime.lastError.message}`);
              return;
            }

            const rawText = (injectionResults && injectionResults[0]) ? injectionResults[0].result : "Sayfa metni okunamadı.";

            // Ekran görüntüsünü (Görseli) al
            chrome.tabs.captureVisibleTab(null, { format: 'jpeg', quality: 60 }, async (dataUrl) => {
              let base64Image = null;
              if (!chrome.runtime.lastError && dataUrl) {
                base64Image = dataUrl.split(',')[1];
              }

              try {
                // Hem resmi hem metni yapay zekaya yolla
                const aiData = await analyzeWithGemini(rawText, apiKey, jobPrompt, base64Image);
                displayResults(aiData);
              } catch (error) {
                showError(`Yapay Zeka Hatası: ${error.message}`);
              }
            });
          });
        } else {
          showError('Lütfen bir LinkedIn sayfasında kullanın.');
        }
      } catch (err) {
        showError(`Tıklama Hatası: ${err.message}`);
      }
    });
  } catch (e) {
    alert("Eklenti başlatma hatası: " + e.message);
  }
});

function showError(msg) {
  document.getElementById('loading').style.display = 'none';
  const resultsDiv = document.getElementById('results');
  resultsDiv.style.display = 'block';
  resultsDiv.innerHTML = `<div class="error-msg">${msg}</div>`;
}

function showLoading() {
  document.getElementById('results').style.display = 'none';
  document.getElementById('loading').style.display = 'block';
}

function displayResults(data) {
  if (!data) return;
  document.getElementById('loading').style.display = 'none';
  const resultsDiv = document.getElementById('results');
  resultsDiv.style.display = 'block';

  // Verileri sayıya dönüştürerek daha güvenli hale getiriyoruz
  const skor = parseInt(data.genel_skor) || 0;
  const rawAnaliz = data.detayli_analiz || {};
  const analiz = {
    teknik: parseInt(rawAnaliz.teknik) || 0,
    deneyim: parseInt(rawAnaliz.deneyim) || 0,
    egitim: parseInt(rawAnaliz.egitim) || 0,
    uyum: parseInt(rawAnaliz.uyum) || 0,
    sosyal_beceriler: parseInt(rawAnaliz.sosyal_beceriler) || 0
  };

  const ozet = data.ai_ozet || "Özet oluşturulamadı.";
  const gucluYonler = Array.isArray(data.guclu_yonler) ? data.guclu_yonler : [];
  const riskler = Array.isArray(data.riskler) ? data.riskler : [];

  const html = `
    <div class="grid-container">
      <div class="card">
        <div class="score-container">
          <svg viewBox="0 0 36 36" class="circular-chart">
            <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
            <path class="circle" stroke="#10b981" stroke-dasharray="${skor}, 100" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
            <text x="18" y="20.35" class="percentage">%${skor}</text>
          </svg>
          <div class="score-label">GENEL SKOR</div>
        </div>
      </div>

      <div class="card">
        <h3 class="section-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#06b6d4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V10"/><path d="M18 20V4"/><path d="M6 20V14"/></svg>
          Detaylı Analiz
        </h3>
        
        <div class="bar-item">
          <div class="bar-header">
            <span class="bar-label">TEKNİK</span>
            <span class="bar-value">%${analiz.teknik}</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill bg-green" style="width: ${analiz.teknik}%"></div>
          </div>
        </div>
        
        <div class="bar-item">
          <div class="bar-header">
            <span class="bar-label">DENEYİM</span>
            <span class="bar-value">%${analiz.deneyim}</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill bg-green" style="width: ${analiz.deneyim}%"></div>
          </div>
        </div>
        
        <div class="bar-item">
          <div class="bar-header">
            <span class="bar-label">EĞİTİM</span>
            <span class="bar-value">%${analiz.egitim}</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill bg-cyan" style="width: ${analiz.egitim}%"></div>
          </div>
        </div>
        
        <div class="bar-item">
          <div class="bar-header">
            <span class="bar-label">UYUM</span>
            <span class="bar-value">%${analiz.uyum}</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill bg-green" style="width: ${analiz.uyum}%"></div>
          </div>
        </div>
        
        <div class="bar-item">
          <div class="bar-header">
            <span class="bar-label">SOSYAL BECERİLER</span>
            <span class="bar-value">%${analiz.sosyal_beceriler}</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill bg-green" style="width: ${analiz.sosyal_beceriler}%"></div>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <h3 class="section-title">AI Özet</h3>
      <div class="ai-summary">${ozet}</div>
      
      <div class="lists-grid">
        <div>
          <div class="list-title strengths">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            GÜÇLÜ YÖNLER
          </div>
          <ul class="strengths">
            ${gucluYonler.map(item => `<li>${item}</li>`).join('')}
          </ul>
        </div>
        
        <div>
          <div class="list-title risks">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#06b6d4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            RİSKLER / GELİŞİM
          </div>
          <ul class="risks">
            ${riskler.map(item => `<li>${item}</li>`).join('')}
          </ul>
        </div>
      </div>
    </div>
  `;

  resultsDiv.innerHTML = html;
}

// Sekmede çalıştırılacak script: Sayfanın ana metnini alır
function getPageText() {
  try {
    let text = "SAYFA BASLIGI: " + document.title + "\n";
    text += "PROFIL URL: " + window.location.href + "\n\n";

    const mainNode = document.querySelector('main');
    if (mainNode) {
      text += mainNode.innerText;
    }

    return text.replace(/\n\s*\n/g, '\n\n').substring(0, 60000);
  } catch (err) {
    return "HATA: " + err.message;
  }
}

// Yapay zekaya (Gemini) istek atan fonksiyon - EKRAN GORUNTUSU DESTEKLI
async function analyzeWithGemini(text, apiKey, jobPrompt, base64Image) {
  const uyumKriteriText = jobPrompt
    ? `Kullanici bu aday icin su pozisyonu/kriterleri aramaktadir: "${jobPrompt}". "uyum" skorunu, adayin deneyimlerinin bu kriterlere ne kadar uygun olduguna gore degerlendir.`
    : `"uyum" skorunu adayin genel sektor tecrubesine ve kidemine gore degerlendir.`;

  const prompt = `Sen uzman bir IK Yoneticisi ve Technical Recruiter'sin.
Sana bir LinkedIn profil sayfasindan alinmis EKRAN GORUNTUSU ve metin veriliyor.

KRITIK KURALLAR:
1. EKRAN GORUNTUSUNU COK DIKKATLI INCELE! Gorseldeki profil fotografi, isim, unvan, deneyim listesi, egitim bilgileri ve yetkinlikleri oku.
2. Gorseldeki ASIL PROFIL SAHIBI (buyuk fontla yazilmis isim ve fotograf) ADAYDIR. Ust menude veya yan barda gorunen ziyaretci adini (Kaan vb.) KESINLIKLE DIKKATE ALMA.
3. Hem gorselden hem metinden bilgi topla. Eger metinde eksik bilgi varsa gorselden tamamla.
4. Adayin tum unvanlarini (Software Engineer, Founder, Head of Engineering vb.) gercek bir deneyim olarak kabul et. ASLA 0 puan verme!

${uyumKriteriText}

Asagidaki formatta gecerli bir JSON uret:
{
  "genel_skor": 85,
  "detayli_analiz": {
    "teknik": 90,
    "deneyim": 95,
    "egitim": 80,
    "uyum": 88,
    "sosyal_beceriler": 85
  },
  "ai_ozet": "Adayin 3-4 cumlelik profesyonel ozeti",
  "guclu_yonler": ["guclu yon 1", "guclu yon 2", "guclu yon 3"],
  "riskler": ["risk 1", "risk 2"]
}

Metin Verisi:
---
${text}
---
`;

  // Multimodal parts: metin + gorsel
  const parts = [{ text: prompt }];

  if (base64Image) {
    parts.push({
      inlineData: {
        mimeType: "image/jpeg",
        data: base64Image
      }
    });
  }

  const fetchWithModel = async (model) => {
    return await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: parts }],
        generationConfig: {
          temperature: 0.1,
          response_mime_type: "application/json"
        }
      })
    });
  };

  let response = await fetchWithModel('gemini-2.5-flash');
  if (response.status === 404) response = await fetchWithModel('gemini-2.0-flash');
  if (!response.ok) throw new Error(`API Hatasi: ${response.status}`);

  const data = await response.json();
  let resultText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  if (!resultText) throw new Error("Yapay zeka veri dondurmedi.");

  try {
    return JSON.parse(resultText.trim());
  } catch (e) {
    const cleaned = resultText.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleaned);
  }
}
