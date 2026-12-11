/**
 * Hungarian, English, Romanian and Spanish interface text. The archive data itself is in English (its dance-type
 * names come from the English Néptánc Tudástár catalogue); the Hungarian interface shows the
 * Hungarian catalogue's names for them, or the English name when it has none. Dance types keep their original Hungarian names in the
 * Romanian and Spanish interfaces, which link to the English archive (it has no catalogue in those).
 */
import archiveNames from '../data/archive-names.json';
import { countryOf } from './countries';
import { ISOLATES, ISOLATES_NAME, subregion, type DialectGroup } from './dialects';
import { capitalise } from './text';

export type Lang = 'hu' | 'en' | 'ro' | 'es';
/** The languages in the order the switch shows them. */
export const LANGS: readonly Lang[] = ['hu', 'en', 'ro', 'es'];

/** Plural forms by `Intl.PluralRules` category; `few` is for Romanian (2–19: "3 sate", 20+: "20 de sate"). */
type Plural = { one: string; few?: string; other: string };

export const STRINGS = {
  en: {
    title: 'Folktérkép',
    tagline: 'Hungarian village folk dances, on the map and on film',
    description: 'Village folk dances of the historic Kingdom of Hungary, with archive films from Néptánc Tudástár.',
    lede: 'Village dances of the former Kingdom of Hungary, filmed in the field from the 1930s onwards.',
    mapLabel: 'Map of village folk dances',
    sidebarLabel: 'About and filters',
    toggleFilters: 'Show or hide filters',
    filtersButton: 'Filters',
    language: 'Language',
    layersLabel: 'Map layers',
    layersToggles: 'Layers',
    mapKey: 'Key',
    kingdom1914: 'Kingdom of Hungary, 1914',
    croatia: 'Croatia-Slavonia (autonomous)',
    presentBorders: 'Present-day borders',
    dialectRegions: 'Dance dialect regions (approximate)',
    regionsNote: "Drawn around the archive's villages; the archive publishes no boundaries.",
    villageDots: 'Village with films (larger: more films)',
    isolatesHint: 'Villages whose films the archive gives no dance dialect',
    archiveRecord: 'Archive record {id}',
    dialectsHeading: 'Dance dialects',
    dialectNote: 'Areas are approximate. Open a dialect to see its sub-dialects.',
    showAll: 'Show all',
    clearType: 'Show all dance types',
    expandGroup: 'Show the sub-regions of {name}',
    searchLabel: 'Find a village',
    mapKeys: 'Map. Press N to open the next village in view, P the previous one.',
    searchPlaceholder: 'Find a village…',
    noVillageFound: 'No village found',
    searchHint: 'Try the Hungarian or present-day name, a dance dialect or a dance type.',
    filtersCleared: 'Filters cleared to show {name}.',
    undo: 'Undo',
    danceDialect: 'Dance dialect',
    loadError: 'The map data could not be loaded. Please reload the page.',
    loading: 'Loading the villages…',
    reload: 'Reload',
    soundHeading: 'Sound',
    allFilms: 'All films',
    soundOnly: 'With sound only',
    soundFilm: 'Sound',
    soundFilmTitle: 'Film with sound',
    noSoundFilm: 'No sound',
    noSoundFilmTitle: 'Film without sound',
    credit:
      'Data &amp; films: <a href="https://neptanctudastar.abtk.hu/en/dances" target="_blank" rel="noopener">Néptánc Tudástár</a>, HUN-REN BTK Institute for Musicology. 1914 borders: <a href="https://histogis.acdh.oeaw.ac.at/" target="_blank" rel="noopener">HistoGIS</a> (ÖAW, CC BY 4.0). Map data: Natural Earth, GeoNames.',
    support:
      'Developed by <a href="https://leventezoltan.com" target="_blank" rel="noopener">Levente Zoltán</a>. Enjoying the map? Support its development on <a href="https://ko-fi.com/leventezoltan" target="_blank" rel="noopener">Ko-fi</a>: donations help maintain the site and development costs.',
    panelLabel: 'Village dances',
    close: 'Close',
    wholeKingdom: 'Show the whole kingdom',
    playerLabel: 'Dance film',
    closeVideo: 'Close video',
    villages: { one: '{n} village', other: '{n} villages' },
    danceFilms: { one: '{n} dance film', other: '{n} dance films' },
    films: { one: '{n} film', other: '{n} films' },
    county: '{name} county',
    recorded: 'recorded {year}',
    collectedBy: 'Collected by {names}',
    andOthers: '{names} and {n} others',
    noVideo: 'No video',
    play: 'Play {name} on YouTube',
    recVillage: 'Village',
    recToday: 'Today',
    recCounty: 'County',
    recDialect: 'Dance dialect',
    recType: 'Dance type',
    recYear: 'Year filmed',
    recCollector: 'Collector',
    recCollectors: 'Collectors',
    recArchiveNo: 'Archive no.',
    recSound: 'Sound',
    recYes: 'Yes',
    recNo: 'No',
    viewInArchive: 'Open in the Néptánc Tudástár archive',
    openOnYoutube: 'Watch on YouTube',
    regionView: 'Regions on the map',
    mainDialects: 'Main dialects',
    allSubDialects: 'All sub-dialects',
    notPlaying: 'Film not playing?',
    details: 'Details',
    keyHint: 'N / P: next or previous village in view',
    keysHelp: 'Keys: N / P next or previous village · ← → films · Esc close',
    danceIndex: 'Dances in this village',
    takeOf: 'film {n} of {of}',
    prevFilm: 'Previous film',
    nextFilm: 'Next film',
    themeHeading: 'Theme',
    themeArchive: 'Archive',
    themeKekfesto: 'Kékfestő',
    tourLabel: 'How to use the map',
    tourCount: '{n} of {of}',
    tourSkip: 'Skip',
    tourBack: 'Back',
    tourNext: 'Next',
    tourDone: 'Start exploring',
    tourOpen: 'How it works',
    tourWelcomeTitle: 'Welcome to Folktérkép',
    tourWelcomeBody: 'Each dot on the map is a village where folk dances were filmed. Larger dots have more films.',
    tourVillageTitle: 'Open a village',
    tourVillageBody:
      "Click or tap a dot to list the village's dances, then pick one to play its film. Drag and zoom to move around.",
    tourSearchTitle: 'Search',
    tourSearchBody: 'Type in the search box to find a village, a dance dialect or a dance type such as legényes.',
    tourFilterTitle: 'Filter the map',
    tourFilterBody:
      'Under Filters you can pick dance dialects, keep only films with sound and change the theme. HU / EN / RO / ES switches the language.',
  },
  hu: {
    title: 'Folktérkép',
    tagline: 'Magyar falusi néptáncok térképen és filmen',
    description: 'A történelmi Magyar Királyság falusi néptáncai a Néptánc Tudástár archív filmjeivel.',
    lede: 'Az egykori Magyar Királyság falusi táncai, az 1930-as évektől terepen filmezve.',
    mapLabel: 'A falusi néptáncok térképe',
    sidebarLabel: 'Bemutatás és szűrők',
    toggleFilters: 'Szűrők megjelenítése vagy elrejtése',
    filtersButton: 'Szűrők',
    language: 'Nyelv',
    layersLabel: 'Térképrétegek',
    layersToggles: 'Rétegek',
    mapKey: 'Jelmagyarázat',
    kingdom1914: 'Magyar Királyság, 1914',
    croatia: 'Horvát-Szlavónország (autonóm)',
    presentBorders: 'Mai országhatárok',
    dialectRegions: 'Táncdialektus-területek (közelítő)',
    regionsNote: 'Az archívum falvai köré rajzolva; az archívum nem közöl határokat.',
    villageDots: 'Falu filmekkel (nagyobb: több film)',
    isolatesHint: 'Falvak, amelyek filmjeihez az archívum nem ad meg táncdialektust',
    archiveRecord: 'Archívumi tétel: {id}',
    dialectsHeading: 'Táncdialektusok',
    dialectNote: 'A területek közelítők. Egy dialektust kinyitva látszanak az aldialektusai.',
    showAll: 'Összes',
    clearType: 'Összes tánctípus',
    expandGroup: '{name}: alterületek megjelenítése',
    searchLabel: 'Falu keresése',
    mapKeys: 'Térkép. Az N billentyű a látható következő falut nyitja meg, a P az előzőt.',
    searchPlaceholder: 'Falu keresése…',
    noVillageFound: 'Nincs ilyen falu',
    searchHint: 'Próbálja a magyar vagy a mai nevét, egy táncdialektust vagy egy tánctípust.',
    filtersCleared: 'Szűrők törölve: {name} megjelenítése.',
    undo: 'Visszavonás',
    danceDialect: 'Táncdialektus',
    loadError: 'A térkép adatait nem sikerült betölteni. Kérjük, töltse újra az oldalt.',
    loading: 'A falvak betöltése…',
    reload: 'Újratöltés',
    soundHeading: 'Hang',
    allFilms: 'Minden film',
    soundOnly: 'Csak hangos',
    soundFilm: 'Hangos',
    soundFilmTitle: 'Hangos film',
    noSoundFilm: 'Néma',
    noSoundFilmTitle: 'Hang nélküli film',
    credit:
      'Adatok és filmek: <a href="https://neptanctudastar.abtk.hu/hu/dances" target="_blank" rel="noopener">Néptánc Tudástár</a>, HUN-REN BTK Zenetudományi Intézet. 1914-es határok: <a href="https://histogis.acdh.oeaw.ac.at/" target="_blank" rel="noopener">HistoGIS</a> (ÖAW, CC BY 4.0). Térképadatok: Natural Earth, GeoNames.',
    support:
      'Fejlesztő: <a href="https://leventezoltan.com" target="_blank" rel="noopener">Zoltán Levente</a>. Tetszik a térkép? Támogasd a fejlesztését a <a href="https://ko-fi.com/leventezoltan" target="_blank" rel="noopener">Ko-fi</a>-n: az adományok az oldal fenntartását és a fejlesztés költségeit fedezik.',
    panelLabel: 'A falu táncai',
    close: 'Bezárás',
    wholeKingdom: 'Az egész királyság',
    playerLabel: 'Táncfilm',
    closeVideo: 'Videó bezárása',
    villages: { one: '{n} falu', other: '{n} falu' },
    danceFilms: { one: '{n} táncfilm', other: '{n} táncfilm' },
    films: { one: '{n} film', other: '{n} film' },
    county: '{name} vármegye',
    recorded: 'felvétel: {year}',
    collectedBy: 'Gyűjtötte: {names}',
    andOthers: '{names} és további {n} gyűjtő',
    noVideo: 'Nincs videó',
    play: '{name} lejátszása a YouTube-on',
    recVillage: 'Helység',
    recToday: 'Ma',
    recCounty: 'Vármegye',
    recDialect: 'Táncdialektus',
    recType: 'Tánctípus',
    recYear: 'Felvétel éve',
    recCollector: 'Gyűjtő',
    recCollectors: 'Gyűjtők',
    recArchiveNo: 'Leltári szám',
    recSound: 'Hang',
    recYes: 'Igen',
    recNo: 'Nem',
    viewInArchive: 'Megnyitás a Néptánc Tudástárban',
    openOnYoutube: 'Megnézés a YouTube-on',
    regionView: 'Régiók a térképen',
    mainDialects: 'Fődialektusok',
    allSubDialects: 'Összes aldialektus',
    notPlaying: 'Nem indul a film?',
    details: 'Részletek',
    keyHint: 'N / P: következő vagy előző látható falu',
    keysHelp: 'Billentyűk: N / P következő vagy előző falu · ← → filmek · Esc bezárás',
    danceIndex: 'A falu táncai',
    takeOf: '{n}. film ({of} közül)',
    prevFilm: 'Előző film',
    nextFilm: 'Következő film',
    themeHeading: 'Téma',
    themeArchive: 'Archívum',
    themeKekfesto: 'Kékfestő',
    tourLabel: 'A térkép használata',
    tourCount: '{n} / {of}',
    tourSkip: 'Kihagyás',
    tourBack: 'Vissza',
    tourNext: 'Tovább',
    tourDone: 'Irány a térkép',
    tourOpen: 'Hogyan működik?',
    tourWelcomeTitle: 'Üdvözöljük a Folktérképen',
    tourWelcomeBody:
      'A térkép minden pontja egy falu, ahol néptáncot filmeztek. A nagyobb pontokhoz több film tartozik.',
    tourVillageTitle: 'Nyisson meg egy falut',
    tourVillageBody:
      'Kattintson vagy koppintson egy pontra: megjelennek a falu táncai, és bármelyik filmje lejátszható. A térkép húzható és nagyítható.',
    tourSearchTitle: 'Keresés',
    tourSearchBody: 'A keresőmezőben falut, táncdialektust vagy tánctípust (például legényest) kereshet.',
    tourFilterTitle: 'Szűrés',
    tourFilterBody:
      'A Szűrők alatt táncdialektusokat választhat, csak a hangos filmeket mutathatja, és témát válthat. A HU / EN / RO / ES gombok a nyelvet váltják.',
  },
  ro: {
    title: 'Folktérkép',
    tagline: 'Dansuri populare sătești maghiare, pe hartă și pe film',
    description:
      'Dansurile populare sătești ale Regatului istoric al Ungariei, cu filme de arhivă din Néptánc Tudástár.',
    lede: 'Dansurile sătești ale fostului Regat al Ungariei, filmate pe teren începând cu anii 1930.',
    mapLabel: 'Harta dansurilor populare sătești',
    sidebarLabel: 'Despre și filtre',
    toggleFilters: 'Arată sau ascunde filtrele',
    filtersButton: 'Filtre',
    language: 'Limbă',
    layersLabel: 'Straturile hărții',
    layersToggles: 'Straturi',
    mapKey: 'Legendă',
    kingdom1914: 'Regatul Ungariei, 1914',
    croatia: 'Croația-Slavonia (autonomă)',
    presentBorders: 'Granițele actuale',
    dialectRegions: 'Regiuni de dialect de dans (aproximative)',
    regionsNote: 'Trasate în jurul satelor din arhivă; arhiva nu publică granițe.',
    villageDots: 'Sat cu filme (mai mare: mai multe filme)',
    isolatesHint: 'Sate ale căror filme nu au dialect de dans în arhivă',
    archiveRecord: 'Înregistrarea de arhivă {id}',
    dialectsHeading: 'Dialecte de dans',
    dialectNote: 'Zonele sunt aproximative. Deschideți un dialect pentru a-i vedea subdialectele.',
    showAll: 'Toate',
    clearType: 'Toate tipurile de dans',
    expandGroup: 'Arată subregiunile: {name}',
    searchLabel: 'Caută un sat',
    mapKeys: 'Hartă. Tasta N deschide următorul sat vizibil, P pe cel anterior.',
    searchPlaceholder: 'Caută un sat…',
    noVillageFound: 'Niciun sat găsit',
    searchHint: 'Încercați numele maghiar sau actual, un dialect de dans sau un tip de dans.',
    filtersCleared: 'Filtrele au fost șterse pentru a afișa {name}.',
    undo: 'Anulează',
    danceDialect: 'Dialect de dans',
    loadError: 'Datele hărții nu au putut fi încărcate. Vă rugăm să reîncărcați pagina.',
    loading: 'Se încarcă satele…',
    reload: 'Reîncarcă',
    soundHeading: 'Sunet',
    allFilms: 'Toate filmele',
    soundOnly: 'Doar cu sunet',
    soundFilm: 'Sunet',
    soundFilmTitle: 'Film cu sunet',
    noSoundFilm: 'Fără sunet',
    noSoundFilmTitle: 'Film fără sunet',
    credit:
      'Date și filme: <a href="https://neptanctudastar.abtk.hu/en/dances" target="_blank" rel="noopener">Néptánc Tudástár</a>, Institutul de Muzicologie HUN-REN BTK. Granițele din 1914: <a href="https://histogis.acdh.oeaw.ac.at/" target="_blank" rel="noopener">HistoGIS</a> (ÖAW, CC BY 4.0). Date cartografice: Natural Earth, GeoNames.',
    support:
      'Dezvoltat de <a href="https://leventezoltan.com" target="_blank" rel="noopener">Levente Zoltán</a>. Vă place harta? Susțineți dezvoltarea ei pe <a href="https://ko-fi.com/leventezoltan" target="_blank" rel="noopener">Ko-fi</a>: donațiile ajută la întreținerea site-ului și la costurile de dezvoltare.',
    panelLabel: 'Dansurile satului',
    close: 'Închide',
    wholeKingdom: 'Arată întregul regat',
    playerLabel: 'Film de dans',
    closeVideo: 'Închide videoclipul',
    villages: { one: '{n} sat', few: '{n} sate', other: '{n} de sate' },
    danceFilms: { one: '{n} film de dans', few: '{n} filme de dans', other: '{n} de filme de dans' },
    films: { one: '{n} film', few: '{n} filme', other: '{n} de filme' },
    county: 'comitatul {name}',
    recorded: 'înregistrat în {year}',
    collectedBy: 'Culegere: {names}',
    andOthers: '{names} și încă {n}',
    noVideo: 'Fără video',
    play: 'Redă {name} pe YouTube',
    recVillage: 'Sat',
    recToday: 'Astăzi',
    recCounty: 'Comitat',
    recDialect: 'Dialect de dans',
    recType: 'Tip de dans',
    recYear: 'Anul filmării',
    recCollector: 'Culegător',
    recCollectors: 'Culegători',
    recArchiveNo: 'Nr. de arhivă',
    recSound: 'Sunet',
    recYes: 'Da',
    recNo: 'Nu',
    viewInArchive: 'Deschide în arhiva Néptánc Tudástár',
    openOnYoutube: 'Urmărește pe YouTube',
    regionView: 'Regiuni pe hartă',
    mainDialects: 'Dialecte principale',
    allSubDialects: 'Toate subdialectele',
    notPlaying: 'Filmul nu pornește?',
    details: 'Detalii',
    keyHint: 'N / P: satul vizibil următor sau anterior',
    keysHelp: 'Taste: N / P satul următor sau anterior · ← → filme · Esc închide',
    danceIndex: 'Dansurile acestui sat',
    takeOf: 'filmul {n} din {of}',
    prevFilm: 'Filmul anterior',
    nextFilm: 'Filmul următor',
    themeHeading: 'Temă',
    themeArchive: 'Arhivă',
    themeKekfesto: 'Kékfestő',
    tourLabel: 'Cum se folosește harta',
    tourCount: '{n} din {of}',
    tourSkip: 'Sari peste',
    tourBack: 'Înapoi',
    tourNext: 'Înainte',
    tourDone: 'Începeți explorarea',
    tourOpen: 'Cum funcționează',
    tourWelcomeTitle: 'Bun venit la Folktérkép',
    tourWelcomeBody:
      'Fiecare punct de pe hartă este un sat în care s-au filmat dansuri populare. Punctele mai mari au mai multe filme.',
    tourVillageTitle: 'Deschideți un sat',
    tourVillageBody:
      'Faceți clic sau atingeți un punct pentru a vedea dansurile satului, apoi alegeți unul pentru a porni filmul. Trageți și măriți harta.',
    tourSearchTitle: 'Căutare',
    tourSearchBody:
      'Scrieți în caseta de căutare pentru a găsi un sat, un dialect de dans sau un tip de dans, de exemplu legényes.',
    tourFilterTitle: 'Filtrați harta',
    tourFilterBody:
      'La Filtre puteți alege dialecte de dans, păstra doar filmele cu sunet și schimba tema. HU / EN / RO / ES schimbă limba.',
  },
  es: {
    title: 'Folktérkép',
    tagline: 'Danzas folclóricas de los pueblos húngaros, en el mapa y en película',
    description:
      'Danzas folclóricas de los pueblos del histórico Reino de Hungría, con películas de archivo de Néptánc Tudástár.',
    lede: 'Danzas de los pueblos del antiguo Reino de Hungría, filmadas sobre el terreno desde los años treinta.',
    mapLabel: 'Mapa de danzas folclóricas de los pueblos',
    sidebarLabel: 'Información y filtros',
    toggleFilters: 'Mostrar u ocultar los filtros',
    filtersButton: 'Filtros',
    language: 'Idioma',
    layersLabel: 'Capas del mapa',
    layersToggles: 'Capas',
    mapKey: 'Leyenda',
    kingdom1914: 'Reino de Hungría, 1914',
    croatia: 'Croacia-Eslavonia (autónoma)',
    presentBorders: 'Fronteras actuales',
    dialectRegions: 'Regiones de dialectos de danza (aproximadas)',
    regionsNote: 'Trazadas alrededor de los pueblos del archivo; el archivo no publica fronteras.',
    villageDots: 'Pueblo con películas (más grande: más películas)',
    isolatesHint: 'Pueblos a cuyas películas el archivo no asigna dialecto de danza',
    archiveRecord: 'Registro de archivo {id}',
    dialectsHeading: 'Dialectos de danza',
    dialectNote: 'Las áreas son aproximadas. Abra un dialecto para ver sus subdialectos.',
    showAll: 'Mostrar todo',
    clearType: 'Todos los tipos de danza',
    expandGroup: 'Mostrar las subregiones de {name}',
    searchLabel: 'Buscar un pueblo',
    mapKeys: 'Mapa. Pulse N para abrir el siguiente pueblo visible y P para el anterior.',
    searchPlaceholder: 'Buscar un pueblo…',
    noVillageFound: 'No se encontró ningún pueblo',
    searchHint: 'Pruebe el nombre húngaro o el actual, un dialecto de danza o un tipo de danza.',
    filtersCleared: 'Se han quitado los filtros para mostrar {name}.',
    undo: 'Deshacer',
    danceDialect: 'Dialecto de danza',
    loadError: 'No se pudieron cargar los datos del mapa. Vuelva a cargar la página.',
    loading: 'Cargando los pueblos…',
    reload: 'Recargar',
    soundHeading: 'Sonido',
    allFilms: 'Todas las películas',
    soundOnly: 'Solo con sonido',
    soundFilm: 'Sonido',
    soundFilmTitle: 'Película con sonido',
    noSoundFilm: 'Sin sonido',
    noSoundFilmTitle: 'Película sin sonido',
    credit:
      'Datos y películas: <a href="https://neptanctudastar.abtk.hu/en/dances" target="_blank" rel="noopener">Néptánc Tudástár</a>, Instituto de Musicología HUN-REN BTK. Fronteras de 1914: <a href="https://histogis.acdh.oeaw.ac.at/" target="_blank" rel="noopener">HistoGIS</a> (ÖAW, CC BY 4.0). Datos del mapa: Natural Earth, GeoNames.',
    support:
      'Desarrollado por <a href="https://leventezoltan.com" target="_blank" rel="noopener">Levente Zoltán</a>. ¿Te gusta el mapa? Apoya su desarrollo en <a href="https://ko-fi.com/leventezoltan" target="_blank" rel="noopener">Ko-fi</a>: las donaciones ayudan a mantener el sitio y a cubrir los costes de desarrollo.',
    panelLabel: 'Danzas del pueblo',
    close: 'Cerrar',
    wholeKingdom: 'Mostrar todo el reino',
    playerLabel: 'Película de danza',
    closeVideo: 'Cerrar el vídeo',
    villages: { one: '{n} pueblo', other: '{n} pueblos' },
    danceFilms: { one: '{n} película de danza', other: '{n} películas de danza' },
    films: { one: '{n} película', other: '{n} películas' },
    county: 'condado de {name}',
    recorded: 'grabado en {year}',
    collectedBy: 'Recopilado por {names}',
    andOthers: '{names} y {n} más',
    noVideo: 'Sin vídeo',
    play: 'Reproducir {name} en YouTube',
    recVillage: 'Pueblo',
    recToday: 'Hoy',
    recCounty: 'Condado',
    recDialect: 'Dialecto de danza',
    recType: 'Tipo de danza',
    recYear: 'Año de grabación',
    recCollector: 'Recopilador',
    recCollectors: 'Recopiladores',
    recArchiveNo: 'N.º de archivo',
    recSound: 'Sonido',
    recYes: 'Sí',
    recNo: 'No',
    viewInArchive: 'Abrir en el archivo Néptánc Tudástár',
    openOnYoutube: 'Ver en YouTube',
    regionView: 'Regiones en el mapa',
    mainDialects: 'Dialectos principales',
    allSubDialects: 'Todos los subdialectos',
    notPlaying: '¿No se reproduce la película?',
    details: 'Detalles',
    keyHint: 'N / P: pueblo visible siguiente o anterior',
    keysHelp: 'Teclas: N / P pueblo siguiente o anterior · ← → películas · Esc cerrar',
    danceIndex: 'Danzas de este pueblo',
    takeOf: 'película {n} de {of}',
    prevFilm: 'Película anterior',
    nextFilm: 'Película siguiente',
    themeHeading: 'Tema',
    themeArchive: 'Archivo',
    themeKekfesto: 'Kékfestő',
    tourLabel: 'Cómo usar el mapa',
    tourCount: '{n} de {of}',
    tourSkip: 'Omitir',
    tourBack: 'Atrás',
    tourNext: 'Siguiente',
    tourDone: 'Empezar a explorar',
    tourOpen: 'Cómo funciona',
    tourWelcomeTitle: 'Le damos la bienvenida a Folktérkép',
    tourWelcomeBody:
      'Cada punto del mapa es un pueblo donde se filmaron danzas folclóricas. Los puntos más grandes tienen más películas.',
    tourVillageTitle: 'Abra un pueblo',
    tourVillageBody:
      'Haga clic o toque un punto para ver las danzas del pueblo y elija una para ver su película. Arrastre y haga zoom para moverse.',
    tourSearchTitle: 'Buscar',
    tourSearchBody:
      'Escriba en el buscador para encontrar un pueblo, un dialecto de danza o un tipo de danza, como el legényes.',
    tourFilterTitle: 'Filtrar el mapa',
    tourFilterBody:
      'En Filtros puede elegir dialectos de danza, dejar solo las películas con sonido y cambiar el tema. HU / EN / RO / ES cambia el idioma.',
  },
} satisfies Record<Lang, Record<string, string | Plural>>;

type Strings = typeof STRINGS.en;
type TextKey = { [K in keyof Strings]: Strings[K] extends string ? K : never }[keyof Strings];
type PluralKey = { [K in keyof Strings]: Strings[K] extends Plural ? K : never }[keyof Strings];

/**
 * Official Hungarian names of the archive's dance types, paired with the English catalogue's names
 * by taxonomy id (generated by `npm run data:names`). Dialects are named by lib/dialects.ts instead.
 */
const ARCHIVE_HU: { types: Record<string, string> } = archiveNames;

let current: Lang = 'en';

export const getLang = (): Lang => current;
export const setLang = (lang: Lang): void => {
  current = lang;
};
export const isLang = (s: unknown): s is Lang => LANGS.includes(s as Lang);

/**
 * The page language: an explicit choice (saved, or from the address) when there is one, else the
 * first supported language the browser asks for (`navigator.languages`), else Hungarian.
 */
export function detectLang(chosen: string | null, browser: readonly string[] = []): Lang {
  if (isLang(chosen)) return chosen;
  const base = browser.map((tag) => tag.split('-')[0].toLowerCase());
  return base.find(isLang) ?? 'hu';
}

const fill = (s: string, params: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`));

export function t(key: TextKey, params: Record<string, string | number> = {}): string {
  return fill(STRINGS[current][key], params);
}

/** Count with its noun, e.g. "3 dances" / "3 tánc". Numbers use the language's digit grouping. */
export function tn(key: PluralKey, n: number): string {
  const p: Plural = STRINGS[current][key];
  const form = n === 1 ? p.one : new Intl.PluralRules(current).select(n) === 'few' ? (p.few ?? p.other) : p.other;
  return fill(form, { n: n.toLocaleString(current) });
}

export const countryName = (iso3: string): string => countryOf(iso3)?.[current] ?? iso3;

/** The language of the archive's pages: Hungarian or English. */
const archiveLang = (): 'hu' | 'en' => (current === 'hu' ? 'hu' : 'en');

/** Name of a dialect sub-region (or of the isolates) in the current language; unknown ids as they are. */
export function displayDialect(id: string): string {
  if (id === ISOLATES) return ISOLATES_NAME[current];
  const s = subregion(id);
  return s ? s[current] : capitalise(id);
}

/** Name of one of the three main dance dialects in the current language. */
export const displayGroup = (g: DialectGroup): string => g[current];

/** The archive's Hungarian name of a dance type (its English one when it has none). */
export const huTypeName = (type: string): string => ARCHIVE_HU.types[type] ?? type;
/** A dance type: the English catalogue's name in English, the original Hungarian one in every other language. */
export const displayType = (type: string): string => (current === 'en' ? type : huTypeName(type));

export const archiveBase = (): string => `https://neptanctudastar.abtk.hu/${archiveLang()}/dances`;
