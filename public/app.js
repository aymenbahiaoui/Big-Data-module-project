
const API = "/api";

let currentPage = 1;
let totalPages = 1;
let toastTimer;

const $ = id => document.getElementById(id);

// Protection du contenu HTML
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// Communication avec le backend
async function api(path, options = {}) {
    const response = await fetch(API + path, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Erreur du serveur");
    }

    return data;
}

// Notifications
function notify(message, error = false) {
    const toast = $("toast");

    toast.textContent = message;
    toast.className = error ? "toast show error" : "toast show";

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.className = "toast";
    }, 3500);
}

// Navigation
async function showPage(page) {
    document.querySelectorAll(".page").forEach(section => {
        section.classList.remove("active");
    });

    document.querySelectorAll(".nav-btn").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === page
        );
    });

    $(page).classList.add("active");

    window.scrollTo({ top: 0, behavior: "smooth" });

    try {
        if (page === "home") await loadHome();

        if (page === "catalogue") await loadMovies(1);

        if (page === "ratings") {
            await loadUsers();
            await loadRatingMovies();
            await loadRatings();
        }

        if (page === "recommendations") {
            await loadUsers();
        }

        if (page === "stats") await loadStats();

    } catch (error) {
        notify(error.message, true);
    }
}

// Icones selon le genre
function movieIcon(genres = []) {
    if (genres.includes("Action")) return "💥";
    if (genres.includes("Animation")) return "🎨";
    if (genres.includes("Horror")) return "👻";
    if (genres.includes("Comedy")) return "😂";
    if (genres.includes("Romance")) return "❤️";
    if (genres.includes("Sci-Fi")) return "🚀";
    if (genres.includes("Adventure")) return "🧭";
    if (genres.includes("Crime")) return "🕵️";
    if (genres.includes("Fantasy")) return "🪄";
    if (genres.includes("War")) return "🎖️";
    if (genres.includes("Drama")) return "🎭";

    return "🎬";
}

// Affichage des genres
function genreBadges(genres = []) {
    return genres.map(genre => `
        <span class="genre">${escapeHTML(genre)}</span>
    `).join("");
}

// Carte d'un film avec affiche TMDB
function movieCard(movie) {
    const id = Number(movie.movieId);

    return `
        <article class="movie-card">

            <div class="movie-cover" data-movie-id="${id}">
                ${movieIcon(movie.genres)}
            </div>

            <div class="movie-body">

                <h3>${escapeHTML(movie.title)}</h3>

                <div class="genres">
                    ${genreBadges(movie.genres)}
                </div>

                ${movie.averageRating != null ? `
                    <div class="rating">
                        ★ ${Number(movie.averageRating).toFixed(2)} / 5
                    </div>
                ` : ""}

                ${movie.reason ? `
                    <div class="reason">
                        ${escapeHTML(movie.reason)}
                    </div>
                ` : ""}

                <button class="secondary"
                        onclick="showMovieDetails(${id})">
                    Voir les détails
                </button>

            </div>

        </article>
    `;
}

// Cartes des statistiques
function statCards(data) {
    const format = number => Number(number).toLocaleString("fr-FR");

    const items = [
        ["🎬", format(data.totalMovies), "Films"],
        ["👥", format(data.totalUsers), "Utilisateurs"],
        ["📝", format(data.totalRatings), "Évaluations"],
        ["⭐", Number(data.averageRating).toFixed(2) + " / 5", "Note moyenne"]
    ];

    return items.map(item => `
        <div class="stat-card">
            <div class="stat-icon">${item[0]}</div>
            <h3>${item[1]}</h3>
            <p>${item[2]}</p>
        </div>
    `).join("");
}

// Page d'accueil
async function loadHome() {
    const data = await api("/stats");

    $("homeStats").innerHTML = statCards(data);

    $("homeMovies").innerHTML = data.topMovies
        .slice(0, 5)
        .map(movieCard)
        .join("");
}

// Charger les genres
async function loadGenres() {
    const genres = await api("/movies/genres");

    $("genreFilter").innerHTML =
        '<option value="">Tous les genres</option>' +
        genres.map(genre => `
            <option value="${escapeHTML(genre)}">
                ${escapeHTML(genre)}
            </option>
        `).join("");
}

// Catalogue des films
async function loadMovies(page = 1) {
    $("movieList").innerHTML =
        '<p class="empty">Chargement des films...</p>';

    try {
        const search = $("searchMovie").value.trim();
        const genre = $("genreFilter").value;

        const params = new URLSearchParams({
            search,
            genre,
            page
        });

        const data = await api("/movies?" + params);

        currentPage = data.page;
        totalPages = Math.max(1, data.totalPages);

        $("movieCount").textContent =
            data.total + " films trouvés";

        $("movieList").innerHTML =
            data.movies.map(movieCard).join("") ||
            '<p class="empty">Aucun film trouvé.</p>';

        $("pageInfo").textContent =
            `Page ${currentPage} / ${totalPages}`;

        $("prevPage").disabled = currentPage <= 1;
        $("nextPage").disabled = currentPage >= totalPages;

    } catch (error) {
        $("movieList").textContent = error.message;
        notify(error.message, true);
    }
}

// Pagination
function changePage(direction) {
    const next = currentPage + direction;

    if (next >= 1 && next <= totalPages) {
        loadMovies(next);
    }
}

// Details d'un film
async function showMovieDetails(movieId) {
    try {
        const movie = await api("/movies/" + movieId);

        const imdbId = movie.links?.imdbId;

        const imdbLink = imdbId
            ? "https://www.imdb.com/title/tt" +
              String(imdbId).padStart(7, "0") + "/"
            : null;

        $("movieDetails").innerHTML = `
            <div class="movie-cover"
                 data-movie-id="${Number(movie.movieId)}">
                ${movieIcon(movie.genres)}
            </div>

            <h2>${escapeHTML(movie.title)}</h2>

            <div class="genres">
                ${genreBadges(movie.genres)}
            </div>

            <p>
                <strong>Identifiant :</strong>
                ${Number(movie.movieId)}
            </p>

            <p class="rating">
                ★ ${Number(movie.averageRating || 0).toFixed(2)} / 5
            </p>

            <p>
                ${Number(movie.totalRatings || 0)} évaluations
            </p>

            ${imdbLink ? `
                <p>
                    <a href="${escapeHTML(imdbLink)}"
                       target="_blank"
                       rel="noopener noreferrer">
                        Voir sur IMDb
                    </a>
                </p>
            ` : ""}

            <button class="primary"
                    onclick="rateMovie(${Number(movie.movieId)})">
                Évaluer ce film
            </button>
        `;

        $("movieModal").classList.add("open");

    } catch (error) {
        notify(error.message, true);
    }
}

// Fermer la fenetre des details
function closeModal() {
    $("movieModal").classList.remove("open");
}

// Charger les utilisateurs
async function loadUsers() {
    const users = await api("/users");

    const options = users.map(user => `
        <option value="${Number(user.userId)}">
            Utilisateur ${Number(user.userId)}
        </option>
    `).join("");

    ["ratingUser", "recommendationUser"].forEach(id => {
        const select = $(id);
        const previous = select.value;

        select.innerHTML = options;

        if (previous) select.value = previous;
    });
}

// Recherche de films pour les evaluations
async function loadRatingMovies(selectedId = null) {
    const search = $("ratingMovieSearch").value.trim();

    const data = await api(
        "/movies?" + new URLSearchParams({ search })
    );

    $("ratingMovie").innerHTML = data.movies.map(movie => `
        <option value="${Number(movie.movieId)}">
            ${escapeHTML(movie.title)}
        </option>
    `).join("");

    if (selectedId !== null) {
        await selectRatingMovie(selectedId);
    }
}

// Selectionner un film
async function selectRatingMovie(movieId) {
    const select = $("ratingMovie");

    const exists = Array.from(select.options).some(
        option => Number(option.value) === Number(movieId)
    );

    if (!exists) {
        const movie = await api("/movies/" + movieId);

        select.add(new Option(movie.title, movie.movieId));
    }

    select.value = String(movieId);
}

// Evaluer depuis le catalogue
async function rateMovie(movieId) {
    closeModal();

    await showPage("ratings");

    try {
        await selectRatingMovie(movieId);

        $("ratingForm").scrollIntoView({
            behavior: "smooth"
        });

    } catch (error) {
        notify(error.message, true);
    }
}

// Afficher les evaluations
async function loadRatings() {
    const userId = $("ratingUser").value;

    if (!userId) return;

    $("ratingsList").innerHTML =
        '<tr><td colspan="4">Chargement...</td></tr>';

    try {
        const ratings = await api("/ratings/" + userId);

        $("ratingsList").innerHTML = ratings.map(item => `
            <tr>
                <td>${escapeHTML(item.title)}</td>

                <td>${genreBadges(item.genres)}</td>

                <td class="rating">
                    ★ ${Number(item.rating)} / 5
                </td>

                <td>
                    <div class="table-actions">

                        <button class="secondary"
                            onclick="editRating(
                                ${Number(item.movieId)},
                                ${Number(item.rating)}
                            )">
                            Modifier
                        </button>

                        <button class="danger"
                            onclick="deleteRating(
                                ${Number(item.userId)},
                                ${Number(item.movieId)}
                            )">
                            Supprimer
                        </button>

                    </div>
                </td>
            </tr>
        `).join("") || `
            <tr>
                <td colspan="4">Aucune évaluation.</td>
            </tr>
        `;

    } catch (error) {
        $("ratingsList").innerHTML = "";
        notify(error.message, true);
    }
}

// Ajouter ou modifier une evaluation
async function saveRating(event) {
    event.preventDefault();

    const button = event.currentTarget.querySelector(
        'button[type="submit"]'
    );

    button.disabled = true;

    try {
        const result = await api("/ratings", {
            method: "POST",
            body: JSON.stringify({
                userId: Number($("ratingUser").value),
                movieId: Number($("ratingMovie").value),
                rating: Number($("ratingValue").value)
            })
        });

        notify(result.message);

        await loadRatings();

    } catch (error) {
        notify(error.message, true);
    } finally {
        button.disabled = false;
    }
}

// Modifier une evaluation
async function editRating(movieId, rating) {
    try {
        await selectRatingMovie(movieId);

        $("ratingValue").value = String(rating);

        $("ratingForm").scrollIntoView({
            behavior: "smooth"
        });

        notify("Modifiez la note puis enregistrez.");

    } catch (error) {
        notify(error.message, true);
    }
}

// Supprimer une evaluation
async function deleteRating(userId, movieId) {
    if (!confirm("Voulez-vous supprimer cette évaluation ?")) {
        return;
    }

    try {
        const result = await api(
            `/ratings/${userId}/${movieId}`,
            { method: "DELETE" }
        );

        notify(result.message);

        await loadRatings();

    } catch (error) {
        notify(error.message, true);
    }
}

// Recommandations Neo4j
async function loadRecommendations() {
    const userId = $("recommendationUser").value;

    if (!userId) return;

    $("recommendationList").innerHTML = `
        <p class="empty">
            Analyse de vos goûts avec Neo4j...
        </p>
    `;

    try {
        const data = await api(
            "/recommendations/" + userId
        );

        $("recommendationList").innerHTML =
            data.recommendations.map(movieCard).join("") ||
            '<p class="empty">Aucune recommandation disponible.</p>';

        notify(data.total + " recommandations générées");

    } catch (error) {
        $("recommendationList").textContent = error.message;
        notify(error.message, true);
    }
}

// Tableau de bord MongoDB
async function loadStats() {
    const data = await api("/stats");

    $("statsCards").innerHTML = statCards(data);

    const max = Math.max(
        1,
        ...data.popularGenres.map(item => item.count)
    );

    $("genresChart").innerHTML =
        data.popularGenres.map(item => `
            <div class="chart-row">

                <div class="chart-label">
                    <span>${escapeHTML(item.genre)}</span>

                    <span>
                        ${Number(item.count).toLocaleString("fr-FR")}
                    </span>
                </div>

                <div class="chart-track">
                    <div class="chart-bar"
                         style="width:${item.count / max * 100}%">
                    </div>
                </div>

            </div>
        `).join("");

    $("topMovies").innerHTML =
        data.topMovies.map((movie, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHTML(movie.title)}</td>

                <td class="rating">
                    ★ ${Number(movie.averageRating).toFixed(2)}
                </td>

                <td>${Number(movie.totalRatings)}</td>
            </tr>
        `).join("");
}

// Limiter les recherches successives
function debounce(fn, delay = 350) {
    let timer;

    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

// ==========================================
// INTEGRATION TMDB
// ==========================================

// Cache des affiches
const posterCache = new Map();

// Charger automatiquement les affiches
async function loadPosters() {
    const covers = document.querySelectorAll(
        ".movie-cover[data-movie-id]:not([data-loaded])"
    );

    await Promise.allSettled(
        Array.from(covers).map(async cover => {

            cover.dataset.loaded = "true";

            const id = cover.dataset.movieId;

            try {
                if (!posterCache.has(id)) {
                    posterCache.set(
                        id,
                        api("/posters/" + id)
                    );
                }

                const data = await posterCache.get(id);

                // Garder l'emoji si aucune affiche
                if (!data.poster) return;

                const img = new Image();

                img.alt = "Affiche du film";

                img.style.cssText = `
                    width: 100%;
                    height: 100%;
                    object-fit: cover;
                    display: block;
                `;

                img.onload = () => {
                    if (cover.isConnected) {
                        cover.replaceChildren(img);
                    }
                };

                img.onerror = () => {
                    console.warn(
                        "Image TMDB indisponible :", id
                    );
                };

                img.src = data.poster;

            } catch (error) {
                posterCache.delete(id);

                console.warn(
                    "Affiche indisponible :",
                    id,
                    error.message
                );
            }
        })
    );
}

// Detecter les nouvelles cartes de films
function initPosters() {
    const observer = new MutationObserver(() => {
        loadPosters();
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    loadPosters();
}

// ==========================================
// INITIALISATION DE L'APPLICATION
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    initPosters();

    document.querySelectorAll(".nav-btn").forEach(button => {
        button.addEventListener("click", () => {
            showPage(button.dataset.page);
        });
    });

    $("searchMovie").addEventListener(
        "input",
        debounce(() => loadMovies(1))
    );

    $("genreFilter").addEventListener(
        "change",
        () => loadMovies(1)
    );

    $("ratingUser").addEventListener(
        "change",
        loadRatings
    );

    $("ratingMovieSearch").addEventListener(
        "input",
        debounce(() => {
            loadRatingMovies().catch(error => {
                notify(error.message, true);
            });
        })
    );

    $("ratingForm").addEventListener(
        "submit",
        saveRating
    );

    $("movieModal").addEventListener("click", event => {
        if (event.target === $("movieModal")) {
            closeModal();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeModal();
        }
    });

    try {
        await loadGenres();
    } catch (error) {
        notify(error.message, true);
    }

    await showPage("home");
});
