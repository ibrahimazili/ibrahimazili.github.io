// ------------------------------------------------------------
// Hava durumu sayfasının mantığı.
// Akış: şehir adı -> koordinat bul -> hava durumu verisini çek -> ekrana yaz
// ------------------------------------------------------------

// HTML'deki elemanlara erişmek için referanslar alıyoruz
const form = document.getElementById('search-form');
const input = document.getElementById('city-input');
const statusEl = document.getElementById('status');
const resultEl = document.getElementById('result');

// Open-Meteo hava durumunu "kod" olarak verir (0 = açık, 61 = yağmur gibi).
// Bu liste kodu okunabilir bir açıklamaya ve ikona çevirir.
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

// Ekranda durum mesajı göstermek için yardımcı fonksiyon
function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle('error', isError);
}

// 1. ADIM: Şehir adından koordinat (enlem/boylam) bul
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
    throw new Error('Şehir bulunamadı. Yazımı kontrol edip tekrar dene.');
  }
  return data.results[0];
}

// 2. ADIM: Koordinatlarla hava durumu verisini çek
async function fetchWeather(latitude, longitude) {
  const url = 'https://api.open-meteo.com/v1/forecast'
    + '?latitude=' + latitude
    + '&longitude=' + longitude
    + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code'
    + '&daily=weather_code,temperature_2m_max,temperature_2m_min'
    + '&timezone=auto&forecast_days=5';

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Hava durumu verisi alınamadı. Biraz sonra tekrar dene.');
  }
  return response.json();
}

// 3. ADIM: Gelen veriyi ekrana yaz
function showWeather(place, weather) {
  const current = weather.current;
  const now = describeWeather(current.weather_code);

  // Şehir adı: "İstanbul, Türkiye" gibi
  const placeName = place.country ? place.name + ', ' + place.country : place.name;
  document.getElementById('city-name').textContent = placeName;
  document.getElementById('current-icon').textContent = now.icon;
  document.getElementById('current-desc').textContent = now.text;
  document.getElementById('current-temp').textContent = Math.round(current.temperature_2m) + '°C';
  document.getElementById('feels-like').textContent = Math.round(current.apparent_temperature) + '°C';
  document.getElementById('humidity').textContent = '%' + current.relative_humidity_2m;
  document.getElementById('wind').textContent = Math.round(current.wind_speed_10m) + ' km/sa';

  // 5 günlük tahmin kartlarını baştan oluştur
  const forecastEl = document.getElementById('forecast');
  forecastEl.textContent = '';

  weather.daily.time.forEach((dateString, i) => {
    const day = describeWeather(weather.daily.weather_code[i]);
    const dayName = new Date(dateString + 'T12:00:00')
      .toLocaleDateString('tr-TR', { weekday: 'short', day: 'numeric', month: 'short' });

    const card = document.createElement('div');
    card.className = 'day';

    const nameEl = document.createElement('div');
    nameEl.className = 'day-name';
    nameEl.textContent = dayName;

    const iconEl = document.createElement('div');
    iconEl.className = 'day-icon';
    iconEl.textContent = day.icon;

    const tempsEl = document.createElement('div');
    tempsEl.className = 'day-temps';
    const high = document.createElement('strong');
    high.textContent = Math.round(weather.daily.temperature_2m_max[i]) + '°';
    const low = document.createElement('span');
    low.className = 'low';
    low.textContent = ' / ' + Math.round(weather.daily.temperature_2m_min[i]) + '°';
    tempsEl.append(high, low);

    card.append(nameEl, iconEl, tempsEl);
    forecastEl.append(card);
  });

  resultEl.hidden = false;
}

// Form gönderilince (Ara butonu veya Enter) çalışır
form.addEventListener('submit', async (event) => {
  event.preventDefault(); // sayfanın yenilenmesini engelle

  const city = input.value.trim();
  if (!city) return;

  setStatus('Yükleniyor...');
  resultEl.hidden = true;

  try {
    const place = await findCity(city);
    const weather = await fetchWeather(place.latitude, place.longitude);
    showWeather(place, weather);
    setStatus('');
  } catch (error) {
    // İnternet yoksa fetch de hata verir, onu da burada yakalıyoruz
    setStatus(error.message || 'Bir hata oluştu. İnternet bağlantını kontrol et.', true);
  }
});
