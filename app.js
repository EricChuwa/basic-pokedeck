const API_BASE = 'https://pokeapi.co/api/v2';
const BATCH_SIZE = 50;

let currentOffset = 0;
let totalCount    = 0;
let isLoading     = false;

// ── Helpers ──────────────────────────────────────────────────────────────────

function typeBadge(type) {
  return `<span class="type-badge type-${type}">${type}</span>`;
}

function pad(n) {
  return String(n).padStart(3, '0');
}

// ── Data fetching ─────────────────────────────────────────────────────────────

async function fetchPokemonList(offset) {
  const res = await fetch(`${API_BASE}/pokemon?limit=${BATCH_SIZE}&offset=${offset}`);
  if (!res.ok) throw new Error('Failed to fetch Pokémon list');
  const data = await res.json();
  totalCount = data.count;
  return data.results; // [{ name, url }, …]
}

async function fetchPokemonBasic(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}`);
  return res.json();
}

// ── Card builder ──────────────────────────────────────────────────────────────

function buildCard(pokemon) {
  const id     = pokemon.id;
  const name   = pokemon.name;
  const sprite =
    pokemon.sprites.other['official-artwork'].front_default ||
    pokemon.sprites.front_default;
  const types  = pokemon.types.map(t => typeBadge(t.type.name)).join('');

  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = `
    <span class="card-number">#${pad(id)}</span>
    <img src="${sprite}" alt="${name}" loading="lazy" />
    <h2>${name}</h2>
    <div class="types">${types}</div>
    <a class="btn" href="details.html?id=${id}">View Details</a>
  `;
  return card;
}

// ── Load-more button state ────────────────────────────────────────────────────

function syncLoadMoreBtn() {
  const btn = document.getElementById('load-more-btn');
  if (!btn) return;

  if (currentOffset >= totalCount) {
    btn.style.display = 'none';
  } else {
    btn.style.display = 'inline-flex';
    btn.textContent   = `See 50 More  ·  ${currentOffset} / ${totalCount}`;
    btn.disabled      = false;
  }
}

// ── Index page ────────────────────────────────────────────────────────────────

async function loadBatch(offset) {
  const list = await fetchPokemonList(offset);
  return Promise.all(list.map(p => fetchPokemonBasic(p.url)));
}

async function loadIndex() {
  const grid = document.getElementById('pokemon-grid');
  if (!grid) return;

  try {
    const pokemonData = await loadBatch(0);
    currentOffset = BATCH_SIZE;

    grid.innerHTML = '';
    pokemonData.forEach(p => grid.appendChild(buildCard(p)));
    syncLoadMoreBtn();
  } catch (err) {
    grid.innerHTML = `<p class="loader">Error loading Pokémon: ${err.message}</p>`;
  }
}

async function loadMore() {
  const grid = document.getElementById('pokemon-grid');
  const btn  = document.getElementById('load-more-btn');
  if (!grid || isLoading) return;

  isLoading    = true;
  btn.textContent = 'Loading…';
  btn.disabled = true;

  try {
    const pokemonData = await loadBatch(currentOffset);
    currentOffset += BATCH_SIZE;
    pokemonData.forEach(p => grid.appendChild(buildCard(p)));
    syncLoadMoreBtn();
  } catch (err) {
    btn.textContent = 'Retry';
    btn.disabled    = false;
  }

  isLoading = false;
}

// ── Details page ──────────────────────────────────────────────────────────────

async function fetchPokemonDetails(id) {
  const res = await fetch(`${API_BASE}/pokemon/${id}`);
  if (!res.ok) throw new Error(`Pokémon #${id} not found`);
  return res.json();
}

function statBar(statName, value) {
  const pct = Math.min((value / 255) * 100, 100).toFixed(1);
  return `
    <div class="stat-bar-row">
      <div class="bar-label"><span>${statName}</span><span>${value}</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
    </div>`;
}

function buildDetails(pokemon) {
  const name     = pokemon.name;
  const id       = pokemon.id;
  const sprite   =
    pokemon.sprites.other['official-artwork'].front_default ||
    pokemon.sprites.front_default;
  const types     = pokemon.types.map(t => typeBadge(t.type.name)).join('');
  const abilities = pokemon.abilities
    .map(a => `<span class="ability-badge">${a.ability.name}</span>`)
    .join('');
  const stats     = pokemon.stats
    .map(s => statBar(s.stat.name, s.base_stat))
    .join('');

  return `
    <div class="details-hero">
      <span class="card-number">#${pad(id)}</span>
      <img src="${sprite}" alt="${name}" />
      <h2>${name}</h2>
      <div class="types">${types}</div>
    </div>

    <p class="section-title">Base Info</p>
    <div class="stats-grid">
      <div class="stat-box">
        <div class="label">Height</div>
        <div class="value">${(pokemon.height / 10).toFixed(1)} m</div>
      </div>
      <div class="stat-box">
        <div class="label">Weight</div>
        <div class="value">${(pokemon.weight / 10).toFixed(1)} kg</div>
      </div>
      <div class="stat-box">
        <div class="label">Base Exp</div>
        <div class="value">${pokemon.base_experience ?? '—'}</div>
      </div>
      <div class="stat-box">
        <div class="label">Moves</div>
        <div class="value">${pokemon.moves.length}</div>
      </div>
    </div>

    <p class="section-title">Abilities</p>
    <div class="abilities-list">${abilities}</div>

    <p class="section-title">Base Stats</p>
    ${stats}
  `;
}

async function loadDetails() {
  const container    = document.getElementById('details-container');
  const nameHeading  = document.getElementById('pokemon-name');
  if (!container) return;

  const params = new URLSearchParams(window.location.search);
  const id     = params.get('id');

  if (!id) {
    container.innerHTML = '<p class="loader">No Pokémon selected.</p>';
    return;
  }

  try {
    const pokemon = await fetchPokemonDetails(id);
    nameHeading.textContent =
      pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1);
    container.innerHTML = buildDetails(pokemon);
  } catch (err) {
    container.innerHTML = `<p class="loader">Error: ${err.message}</p>`;
  }
}

// ── Router ────────────────────────────────────────────────────────────────────

if (document.getElementById('pokemon-grid')) {
  loadIndex();
} else if (document.getElementById('details-container')) {
  loadDetails();
}