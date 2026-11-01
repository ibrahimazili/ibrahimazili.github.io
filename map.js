// ------------------------------------------------------------
// Gezi haritası sayfasının mantığı.
// Yapılanlar: haritayı çiz, şehir ara, haritaya tıklayarak yer ekle,
// her yer için güncel hava durumunu göster, listele, sil ve tarayıcıda sakla.
// ------------------------------------------------------------

const STORAGE_KEY = 'gezi-noktalari';

const form = document.getElementById('search-form');
const input = document.getElementById('city-input');
const statusEl = document.getElementById('status');
const listEl = document.getElementById('place-list');
const emptyNote = document.getElementById('empty-note');

// 1. Haritayı oluştur. [enlem, boylam] ve yakınlaştırma seviyesi.
const map = L.map('map').setView([39, 35], 5);

// Harita görüntülerini (karoları) OpenStreetMap'ten yükle
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© OpenStreetMap katkıda bulunanlar'
}).addTo(map);

// 2. Yerleri tuttuğumuz liste, haritadaki işaretçiler ve hava durumu bilgileri
let places = [];          // { id, name, lat, lng }  -> bunlar kaydedilir
const markers = {};       // id -> Leaflet işaretçisi
const weatherById = {};   // id -> { icon, text, temp, min, max }  -> bunlar kaydedilmez, her açılışta yenilenir

// Hava durumu kodunu okunabilir açıklamaya ve ikona çevirir
function describeWeather(code) {
  if (code === 0) return { text: 'Açık', icon: '☀️' };
  if (code === 1) return { text: 'Çoğunlukla açık', icon: '🌤️' };
  if (code === 2) return { text: 'Parçalı bulutlu', icon: '⛅' };
  if (code === 3) return { text: 'Kapalı', icon: '☁️' };
  if (code === 45 || code === 48) return { text: 'Sisli', icon: '🌫️' };
  if (code >= 51 && code <= 57) return { text: 'Çisenti', icon: '🌦️' };
  if (code >= 61 && code <= 67) return { text: 'Yağmurlu', icon: '🌧️' };
  if (code >= 71 && code <= 77) return { text: 'Karlı', icon: '❄️' };
  if (code >= 80 && code <= 82) return { text: 'Sağanak yağış', icon: '🌧️' };
  if (code === 85 || code === 86) return { text: 'Kar yağışı', icon: '🌨️' };
  if (code >= 95) return { text: 'Fırtına', icon: '⛈️' };
  return { text: 'Bilinmiyor', icon: '🌡️' };
}

// Tarayıcının kalıcı hafızasına (localStorage) kaydet
function savePlaces() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(places));
  } catch (error) {
    // Hafıza kapalıysa sessizce devam et, sayfa yine de çalışır
  }
}

// Kayıtlı yerleri oku
function loadPlaces() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch (error) {
    return [];
  }
}

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle('error', isError);
}

// 3. Bir yerin güncel hava durumunu internetten çek
async function fetchWeather(lat, lng) {
  const url = 'https://api.open-meteo.com/v1/forecast'
    + '?latitude=' + lat
    + '&longitude=' + lng
    + '&current=temperature_2m,weather_code'
    + '&daily=temperature_2m_max,temperature_2m_min'
    + '&timezone=auto&forecast_days=1';

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Hava durumu alınamadı.');
  }

  const data = await response.json();
  const info = describeWeather(data.current.weather_code);
  return {
    icon: info.icon,
    text: info.text,
    temp: Math.round(data.current.temperature_2m),
    min: Math.round(data.daily.temperature_2m_min[0]),
    max: Math.round(data.daily.temperature_2m_max[0])
  };
}

// 4. İşaretçiye tıklayınca açılan balonun içeriğini hazırla
function buildPopup(place) {
  const box = document.createElement('div');

  const title = document.createElement('strong');
  title.textContent = place.name;
  box.append(title);

  const weather = weatherById[place.id];
  const line = document.createElement('div');
  if (weather) {
    line.textContent = weather.icon + ' ' + weather.temp + '°C, ' + weather.text
      + ' (' + weather.min + '° / ' + weather.max + '°)';
  } else {
    line.textContent = 'Hava durumu yükleniyor...';
  }
  box.append(line);

  return box;
}

// 5. Haritaya işaretçi koy ve hava durumunu getir
function addMarker(place) {
  const marker = L.marker([place.lat, place.lng]).addTo(map);
  marker.bindPopup(buildPopup(place));
  markers[place.id] = marker;

  // Hava durumu gelince balonu ve listeyi güncelle
  fetchWeather(place.lat, place.lng)
    .then((weather) => {
      weatherById[place.id] = weather;
      if (markers[place.id]) {
        markers[place.id].setPopupContent(buildPopup(place));
      }
      renderList();
    })
    .catch(() => {
      // Hava durumu gelmezse yer yine de listede kalır
    });
}

// 6. Listeyi ekrana çiz
function renderList() {
  listEl.textContent = '';
  emptyNote.hidden = places.length > 0;

  places.forEach((place) => {
    const item = document.createElement('li');

    const info = document.createElement('div');
    info.className = 'place-info';

    // Yerin adı: tıklayınca haritada oraya gider
    const nameBtn = document.createElement('button');
    nameBtn.type = 'button';
    nameBtn.className = 'place-name';
    nameBtn.textContent = place.name;
    nameBtn.addEventListener('click', () => {
      map.flyTo([place.lat, place.lng], 10);
      markers[place.id].openPopup();
    });
    info.append(nameBtn);

    // Hava durumu varsa küçük bir satır olarak göster
    const weather = weatherById[place.id];
    if (weather) {
      const weatherEl = document.createElement('span');
      weatherEl.className = 'place-weather';
      weatherEl.textContent = weather.icon + ' ' + weather.temp + '°C, ' + weather.text;
      info.append(weatherEl);
    }

    // Sil butonu
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'place-delete';
    deleteBtn.textContent = 'Sil';
    deleteBtn.addEventListener('click', () => removePlace(place.id));

    item.append(info, deleteBtn);
    listEl.append(item);
  });
}

// 7. Yer ekle / sil
function addPlace(name, lat, lng) {
  const place = { id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), name, lat, lng };
  places.push(place);
  addMarker(place);
  savePlaces();
  renderList();
  return place;
}

function removePlace(id) {
  places = places.filter((place) => place.id !== id);
  map.removeLayer(markers[id]);
  delete markers[id];
  delete weatherById[id];
  savePlaces();
  renderList();
}

// 8. Haritaya tıklayınca o noktayı ekle
map.on('click', (event) => {
  const number = places.length + 1;
  addPlace('Nokta ' + number, event.latlng.lat, event.latlng.lng);
});

// 9. Şehir ara: Open-Meteo'nun ücretsiz arama servisini kullan
async function findCity(name) {
  const url = 'https://geocoding-api.open-meteo.com/v1/search'
    + '?name=' + encodeURIComponent(name)
    + '&count=1&language=tr';

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Şehir aranırken bir sorun oluştu. Biraz sonra tekrar dene.');
  }

  const data = await response.json();
  if (!data.results || data.results.length === 0) {
    throw new Error('Yer bulunamadı. Yazımı kontrol edip tekrar dene.');
  }
  return data.results[0];
}

form.addEventListener('submit', async (event) => {
  event.preventDefault(); // sayfanın yenilenmesini engelle

  const query = input.value.trim();
  if (!query) return;

  setStatus('Aranıyor...');

  try {
    const result = await findCity(query);
    const label = result.country ? result.name + ', ' + result.country : result.name;
    const place = addPlace(label, result.latitude, result.longitude);

    map.flyTo([place.lat, place.lng], 9);
    markers[place.id].openPopup();
    input.value = '';
    setStatus('"' + label + '" listene eklendi.');
  } catch (error) {
    setStatus(error.message || 'Bir hata oluştu. İnternet bağlantını kontrol et.', true);
  }
});

// 10. Sayfa açılınca kayıtlı yerleri geri yükle (hava durumları yeniden çekilir)
places = loadPlaces();
places.forEach(addMarker);
renderList();

// Kayıtlı yer varsa harita hepsini gösterecek şekilde ayarlansın
if (places.length > 0) {
  const bounds = L.latLngBounds(places.map((place) => [place.lat, place.lng]));
  map.fitBounds(bounds, { padding: [40, 40], maxZoom: 10 });
}
