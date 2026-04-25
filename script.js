let gdpChart = null;
const MS_IN_YEAR = 365.25 * 24 * 60 * 60 * 1000;
const baseDate = new Date("2026-01-01T00:00:00Z").getTime();

let allCountries = [];
let top10 = [];
let activeHeroTarget = null;
let compareList = []; 
let currentMode = 'single'; 

const heroName = document.getElementById('heroName');
const heroGdp = document.getElementById('heroGdp');
const heroGrowth = document.getElementById('heroGrowth');
const searchInput = document.getElementById('searchInput');
const searchDropdown = document.getElementById('searchDropdown');
const leaderboardDiv = document.getElementById('leaderboard');
const singleView = document.getElementById('singleView');
const compareView = document.getElementById('compareView');
const btnSingle = document.getElementById('btnSingle');
const btnCompare = document.getElementById('btnCompare');

const currencyFormatter = new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', maximumFractionDigits: 0
});

async function init() {
    try {
        const response = await fetch('data.json');
        if (!response.ok) throw new Error("Failed to load JSON");
        
        const dataMap = await response.json();
        allCountries = Object.keys(dataMap).map(code => ({ code: code, ...dataMap[code] }));
        top10 = allCountries.slice(0, 10);
        
        initChart(); 
        buildLeaderboard();
        selectCountry(top10[0].code); 
        setupSearch();
        setupModeToggle();

        requestAnimationFrame(animationLoop);
    } catch (error) {
        console.error(error);
        heroName.innerText = "Security Block: Please run a local server";
        heroGdp.innerText = "$0";
    }
}

function setupModeToggle() {
    btnSingle.addEventListener('click', () => {
        currentMode = 'single';
        btnSingle.classList.add('active');
        btnCompare.classList.remove('active');
        singleView.classList.remove('hidden');
        compareView.classList.add('hidden');
    });

    btnCompare.addEventListener('click', () => {
        currentMode = 'compare';
        btnCompare.classList.add('active');
        btnSingle.classList.remove('active');
        singleView.classList.add('hidden');
        compareView.classList.remove('hidden');
        
        if (compareList.length === 0 && activeHeroTarget) {
            addToCompare(activeHeroTarget);
        }
    });
}

function selectCountry(code) {
    const country = allCountries.find(c => c.code === code);
    if (!country) return;

    if (currentMode === 'single') {
        activeHeroTarget = country;
        heroName.innerText = country.name;
        heroGrowth.innerText = `${country.growth_rate_percent.toFixed(2)}% Real Growth (Est)`;
        
        if (country.target_gdp) {
            document.getElementById('heroTarget').innerText = `2026 Target: ${currencyFormatter.format(country.target_gdp)}`;
        }
        
        window.scrollTo({ top: 0, behavior: 'smooth' });
        
        if (gdpChart && country.history) {
            gdpChart.data.labels = Object.keys(country.history);
            gdpChart.data.datasets[0].data = Object.values(country.history);
            gdpChart.update();
        }
    } else {
        addToCompare(country);
    }

    searchInput.value = '';
    searchDropdown.style.display = 'none';
}

function addToCompare(country) {
    if (compareList.find(c => c.code === country.code)) return;
    if (compareList.length >= 4) compareList.shift(); 
    compareList.push(country);
    renderCompareGrid();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function removeFromCompare(code) {
    compareList = compareList.filter(c => c.code !== code);
    renderCompareGrid();
}

function renderCompareGrid() {
    compareView.innerHTML = compareList.map(c => `
        <div class="compare-card">
            <button class="close-btn" onclick="removeFromCompare('${c.code}')">×</button>
            <div class="comp-name">${c.name}</div>
            <div class="comp-gdp gdp-number" id="comp-meter-${c.code}">$0</div>
            <div class="hero-growth" style="font-size: 0.9rem">${c.growth_rate_percent.toFixed(2)}%</div>
        </div>
    `).join('');
}

function buildLeaderboard() {
    leaderboardDiv.innerHTML = top10.map((country, index) => `
        <div class="lb-row" onclick="selectCountry('${country.code}')">
            <div class="lb-rank">#${index + 1}</div>
            <div class="lb-name">${country.name}</div>
            <div class="lb-gdp gdp-number" id="lb-meter-${country.code}">$0</div>
        </div>
    `).join('');
}

function setupSearch() {
    searchInput.addEventListener('input', (e) => {
        const term = e.target.value.toLowerCase();
        if (term.length < 1) { searchDropdown.style.display = 'none'; return; }

        const matches = allCountries.filter(c => c.name.toLowerCase().includes(term)).slice(0, 5);
        if (matches.length > 0) {
            searchDropdown.innerHTML = matches.map(c => `
                <div class="search-item" onclick="selectCountry('${c.code}')">
                    <span>${c.name}</span>
                    <span style="color: var(--text-muted)">${c.growth_rate_percent.toFixed(2)}%</span>
                </div>
            `).join('');
            searchDropdown.style.display = 'block';
        } else {
            searchDropdown.style.display = 'none';
        }
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-wrapper')) searchDropdown.style.display = 'none';
    });
}

function calculateLiveGdp(baseGdp, growthRatePercent, yearsElapsed) {
    return baseGdp * Math.pow(1 + (growthRatePercent / 100), yearsElapsed);
}

function animationLoop() {
    const yearsElapsed = (Date.now() - baseDate) / MS_IN_YEAR;
    const yearProgressPercent = Math.min(yearsElapsed * 100, 100);

    if (currentMode === 'single' && activeHeroTarget) {
        const liveVal = calculateLiveGdp(activeHeroTarget.base_gdp, activeHeroTarget.growth_rate_percent, yearsElapsed);
        heroGdp.innerText = currencyFormatter.format(liveVal);
        
        const progressElement = document.getElementById('heroProgress');
        if (progressElement) progressElement.style.width = `${yearProgressPercent}%`;
    }

    if (currentMode === 'compare') {
        compareList.forEach(c => {
            const meter = document.getElementById(`comp-meter-${c.code}`);
            if (meter) meter.innerText = currencyFormatter.format(calculateLiveGdp(c.base_gdp, c.growth_rate_percent, yearsElapsed));
        });
    }

    top10.forEach(c => {
        const meter = document.getElementById(`lb-meter-${c.code}`);
        if (meter) meter.innerText = currencyFormatter.format(calculateLiveGdp(c.base_gdp, c.growth_rate_percent, yearsElapsed));
    });

    requestAnimationFrame(animationLoop);
}

function initChart() {
    const ctx = document.getElementById('historicalChart').getContext('2d');
    Chart.defaults.color = '#94a3b8';

    gdpChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [], 
            datasets: [{
                label: 'Nominal GDP',
                data: [], 
                borderColor: '#10b981', 
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                borderWidth: 2,
                pointRadius: 0, 
                pointHitRadius: 10,
                fill: true,
                tension: 0.3 
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { color: 'rgba(255,255,255,0.05)' } },
                y: {
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: {
                        callback: function(value) {
                            if (value >= 1e12) return '$' + (value / 1e12).toFixed(1) + 'T';
                            if (value >= 1e9) return '$' + (value / 1e9).toFixed(0) + 'B';
                            return value;
                        }
                    }
                }
            }
        }
    });
}

init();