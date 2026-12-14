// ------------------------------------------------------------
// Tatil planlayıcı sayfasının mantığı.
//
// ÖNEMLİ: Şu an plan, yapay zekadan DEĞİL, aşağıdaki örnek (MOCK) veriden geliyor.
// Sayfanın geri kalanı (form, liste, harita) gerçek veriyle de aynen çalışacak.
// Yapay zekayı bağladığımızda sadece getPlan() fonksiyonunu değiştireceğiz.
// ------------------------------------------------------------

const form = document.getElementById('trip-form');
const statusEl = document.getElementById('status');
const resultEl = document.getElementById('result');
const daysEl = document.getElementById('plan-days');

// 1. Örnek plan. Yapay zeka bağlanınca da cevap tam bu yapıda gelecek:
//    { title, summary, days: [ { title, stops: [ { time, name, description, lat, lng } ] } ] }
const MOCK_PLAN = {
  title: 'Roma: 3 günlük gezi planı',
  summary: 'Tarihi yapıları, güzel yemekleri ve şehrin sokak hayatını bir araya getiren, rahat tempolu örnek bir plan.',
  days: [
    {
      title: 'Antik Roma',
      stops: [
        { time: '09:00', name: 'Kolezyum', description: 'Roma\'nın en ünlü antik arenası. Kuyruğa girmemek için sabah erken git.', lat: 41.8902, lng: 12.4922 },
        { time: '11:30', name: 'Roma Forumu', description: 'Antik şehrin eski merkezinde harabeler arasında yürüyüş.', lat: 41.8925, lng: 12.4853 },
        { time: '14:00', name: 'Aventine Portakal Bahçesi', description: 'Dinlenmek ve şehre tepeden bakmak için sakin bir nokta.', lat: 41.8847, lng: 12.4796 },
        { time: '16:30', name: 'Trastevere', description: 'Dar sokakları ve restoranlarıyla akşam yemeği için ideal semt.', lat: 41.8867, lng: 12.4694 }
      ]
    },
    {
      title: 'Barok Roma',
      stops: [
        { time: '09:30', name: 'Pantheon', description: 'Yaklaşık iki bin yıllık, kubbesiyle meşhur yapı.', lat: 41.8986, lng: 12.4769 },
        { time: '11:30', name: 'Piazza Navona', description: 'Çeşmeleri ve sokak sanatçılarıyla canlı bir meydan.', lat: 41.8992, lng: 12.4731 },
        { time: '15:00', name: 'Trevi Çeşmesi', description: 'Dilek tutup madeni para atma geleneğinin merkezi.', lat: 41.9009, lng: 12.4833 }
      ]
    },
    {
      title: 'Vatikan',
      stops: [
        { time: '09:00', name: 'Aziz Petrus Meydanı', description: 'Bazilikanın önündeki geniş meydan, önce burayı gez.', lat: 41.9022, lng: 12.4539 },
        { time: '12:00', name: 'Vatikan çevresinde öğle yemeği', description: 'Meydanın yakınındaki yan sokaklarda daha uygun fiyatlı seçenekler bulunur.', lat: 41.9065, lng: 12.4570 }
      ]
    }
  ]
};

// 2. Planı getiren fonksiyon.
//    ŞİMDİ: örnek veriyi biraz bekleterek döndürüyor (gerçek bir istek gibi görünsün diye).
//    SONRA: burası yapay zekaya soran sunucu programımıza istek atacak.
async function getPlan(params) {
  await new Promise((resolve) => setTimeout(resolve, 900));

  // Seçilen gün sayısı kadar günü göster
  return {
    title: MOCK_PLAN.title,
    summary: MOCK_PLAN.summary,
    days: MOCK_PLAN.days.slice(0, params.days)
  };
}

// 3. Harita: ilk plan gösterilirken oluşturulur
let map = null;
let markerLayer = null;
const stopMarkers = [];

function setupMap() {
  if (map) return;
  map = L.map('map').setView([41.9, 12.49], 12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap katkıda bulunanlar'
  }).addTo(map);
  markerLayer = L.layerGroup().addTo(map);
}

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle('error', isError);
}

// 4. Planı ekrana çiz: gün kartları + haritada işaretçiler
function renderPlan(plan) {
  document.getElementById('plan-title').textContent = plan.title;
  document.getElementById('plan-summary').textContent = plan.summary;

  daysEl.textContent = '';
  markerLayer.clearLayers();
  stopMarkers.length = 0;

  const allPoints = [];

  plan.days.forEach((day, dayIndex) => {
    const card = document.createElement('div');
    card.className = 'day-card';

    const heading = document.createElement('h3');
    const label = document.createElement('span');
    label.className = 'day-label';
    label.textContent = (dayIndex + 1) + '. gün';
    heading.append(label, day.title);
    card.append(heading);

    const list = document.createElement('ul');
    list.className = 'stops';

    day.stops.forEach((stop) => {
      // Haritaya işaretçi koy
      const marker = L.marker([stop.lat, stop.lng]).addTo(markerLayer);
      marker.bindPopup('<strong>' + escapeHtml(stop.name) + '</strong>');
      allPoints.push([stop.lat, stop.lng]);

      // Listeye satır ekle: tıklayınca haritada o noktaya gider
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'stop';

      const time = document.createElement('span');
      time.className = 'stop-time';
      time.textContent = stop.time;

      const name = document.createElement('span');
      name.className = 'stop-name';
      name.textContent = stop.name;

      const desc = document.createElement('span');
      desc.className = 'stop-desc';
      desc.textContent = stop.description;

      button.append(time, name, desc);
      button.addEventListener('click', () => {
        map.flyTo([stop.lat, stop.lng], 15);
        marker.openPopup();
      });

      item.append(button);
      list.append(item);
    });

    card.append(list);
    daysEl.append(card);
  });

  // Harita tüm noktaları gösterecek şekilde ayarlansın
  if (allPoints.length > 0) {
    map.fitBounds(L.latLngBounds(allPoints), { padding: [40, 40] });
  }
}

// Popup içine yazı koyarken özel karakterlerin kod gibi çalışmasını engeller
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 5. Form gönderilince
form.addEventListener('submit', async (event) => {
  event.preventDefault(); // sayfanın yenilenmesini engelle

  // Formdaki seçimleri topla
  const params = {
    city: document.getElementById('city').value.trim(),
    days: Number(document.getElementById('days').value),
    budget: document.getElementById('budget').value,
    interests: Array.from(document.querySelectorAll('input[name="interest"]:checked'))
      .map((checkbox) => checkbox.value)
  };

  if (!params.city) return;

  setStatus('Plan hazırlanıyor...');

  try {
    const plan = await getPlan(params);

    // Harita gizliyken oluşturulursa boyutu bozulur, o yüzden önce sonucu göster
    resultEl.hidden = false;
    setupMap();
    map.invalidateSize();
    renderPlan(plan);
    setStatus('');
  } catch (error) {
    setStatus('Plan oluşturulamadı. Biraz sonra tekrar dene.', true);
  }
});
