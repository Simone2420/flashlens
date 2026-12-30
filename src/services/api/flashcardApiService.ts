import { apiClient } from './apiClient';
import {
  ArchivedCardsResponse,
  CustomDeckItem,
  Flashcard,
  HierarchyMegaCategory,
  HubSummaryResponse,
  PaginatedDueResponse,
  ReviewRating,
} from '../../types';
import {
  transformFlashcardFromBackend,
  transformFlashcardToBackend,
} from './transformers';

export interface ListCardsParams {
  cardType?: string;
  category?: string;
  search?: string;
  isFavorite?: boolean;
  onlyDue?: boolean;
  skip?: number;
  limit?: number;
}

class FlashcardApiService {
  /**
   * Obtiene la lista de flashcards del estudiante con filtros avanzados
   */
  public async listCards(params: ListCardsParams = {}): Promise<Flashcard[]> {
    const query = new URLSearchParams();
    if (params.cardType && params.cardType !== 'ALL') query.append('card_type', params.cardType);
    if (params.category) query.append('concept_category', params.category);
    if (params.search) query.append('search', params.search);
    if (params.isFavorite !== undefined) query.append('is_favorite', String(params.isFavorite));
    if (params.skip !== undefined) query.append('skip', String(params.skip));
    if (params.limit !== undefined) query.append('limit', String(params.limit));

    const qs = query.toString();
    const endpoint = `/flashcards/${qs ? `?${qs}` : ''}`;
    const res = await apiClient.get<any[]>(endpoint);
    return Array.isArray(res) ? res.map(transformFlashcardFromBackend) : [];
  }

  /**
   * Crea una nueva tarjeta manual en el backend
   */
  public async createCard(card: Partial<Flashcard>): Promise<Flashcard> {
    const payload = transformFlashcardToBackend(card);
    const res = await apiClient.post('/flashcards/', payload);
    return transformFlashcardFromBackend(res);
  }

  /**
   * Actualiza una tarjeta existente
   */
  public async updateCard(cardId: string, updates: Partial<Flashcard>): Promise<Flashcard> {
    const payload = transformFlashcardToBackend(updates);
    const res = await apiClient.patch(`/flashcards/${cardId}`, payload);
    return transformFlashcardFromBackend(res);
  }

  /**
   * Elimina una tarjeta
   */
  public async deleteCard(cardId: string): Promise<void> {
    await apiClient.delete(`/flashcards/${cardId}`);
  }

  /**
   * Alterna el estado favorito de una tarjeta
   */
  public async toggleFavorite(cardId: string): Promise<Flashcard> {
    const res = await apiClient.post(`/flashcards/${cardId}/favorite`);
    return transformFlashcardFromBackend(res);
  }

  /**
   * Sube una imagen local del dispositivo (file:// o content://) a Cloudinary vía backend
   * y retorna la URL pública HTTPS para sincronización entre Móvil y Web.
   */
  public async uploadImage(imageUri: string): Promise<string | null> {
    try {
      const formData = new FormData();
      const filename = imageUri.split('/').pop() || 'photo.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image/jpeg';

      formData.append('image', {
        uri: imageUri,
        name: filename,
        type,
      } as any);

      const res = await apiClient.uploadMultipart('/flashcards/upload-image', formData);
      return res?.image_url || res?.url || null;
    } catch (err) {
      console.warn('No se pudo subir imagen local a Cloudinary:', err);
      return null;
    }
  }

  /**
   * Escanea una foto desde la cámara hacia el endpoint inteligente de 2 fases:
   * 1) Reutiliza metadatos si el término ya existe.
   * 2) Genera con IA multimodal y guarda en PENDING_REVIEW si es nuevo.
   */
  public async scanLensPhoto(imageUri: string, cefrLevel: string = 'A1'): Promise<Flashcard> {
    const formData = new FormData();
    const filename = imageUri.split('/').pop() || 'photo.jpg';
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : 'image/jpeg';

    formData.append('image', {
      uri: imageUri,
      name: filename,
      type,
    } as any);

    formData.append('cefr_level', cefrLevel);

    const res = await apiClient.uploadMultipart('/flashcards/scan-lens', formData);
    return transformFlashcardFromBackend(res);
  }

  /**
   * Genera el contenido pedagógico de una tarjeta abstracta (regla gramatical, idiom o phrasal verb)
   */
  public async generateAbstractCard(
    concept: string,
    category: string = 'GRAMMAR_RULE',
    level: string = 'A1'
  ): Promise<any> {
    return apiClient.post('/flashcards/generate-abstract', {
      concept,
      category,
      level,
    });
  }

  /**
   * Obtiene el mazo de tarjetas a repasar hoy según el algoritmo SM-2
   */
  public async getDueDeck(): Promise<{ totalDue: number; cards: Flashcard[] }> {
    const res = await apiClient.get('/reviews/due');
    const cards = Array.isArray(res?.cards) ? res.cards.map(transformFlashcardFromBackend) : [];
    return {
      totalDue: res?.total_due || cards.length,
      cards,
    };
  }

  /**
   * Califica una tarjeta con el algoritmo SuperMemo-2 (AGAIN, HARD, GOOD, EASY).
   * Con `source = 'AUDIO_LAB'` el backend aplica un peso reducido (50%) en intervalo/ease.
   */
  public async rateCard(
    cardId: string,
    rating: ReviewRating,
    source: 'MAZO_3D' | 'AUDIO_LAB' = 'MAZO_3D'
  ): Promise<Flashcard> {
    const res = await apiClient.post(`/reviews/${cardId}/rate`, { rating, source });
    return transformFlashcardFromBackend(res);
  }

  /**
   * Consulta si un término en inglés ya existe en el catálogo canónico oficial
   */
  public async lookupCanonical(word: string): Promise<{ found: boolean; card?: Flashcard }> {
    const res = await apiClient.get(`/flashcards/catalog/lookup?word=${encodeURIComponent(word)}`);
    return {
      found: Boolean(res?.found),
      card: res?.card ? transformFlashcardFromBackend(res.card) : undefined,
    };
  }

  /**
   * Adopta una tarjeta canónica existente al mazo del usuario
   */
  public async reuseCanonical(sourceCardId: string): Promise<Flashcard> {
    const res = await apiClient.post(`/flashcards/catalog/reuse/${sourceCardId}`);
    return transformFlashcardFromBackend(res);
  }
  public async getHubSummary(): Promise<HubSummaryResponse> {
    const res = await apiClient.get<any>('/flashcards/hub-summary');
    return {
      total_cards: Number(res?.total_cards ?? res?.counts?.all ?? 0),
      archived_count: Number(res?.archived_count ?? res?.counts?.archived ?? 0),
      total_due: Number(res?.total_due ?? 0),
      batch_limit: Number(res?.batch_limit ?? res?.pace_limit ?? 15),
      avalanche_active: Boolean(res?.avalanche_active ?? res?.avalanche_mode),
      learning_pace: res?.learning_pace || 'MEDIUM',
      mazo_front_mode: res?.mazo_front_mode || 'ENGLISH_IMAGE',
      mazo_minimal_mode: Boolean(res?.mazo_minimal_mode),
      career_track: res?.career_track || null,
      counts: res?.counts,
    };
  }

  public async getHierarchy(): Promise<HierarchyMegaCategory[]> {
    const res = await apiClient.get<any>('/flashcards/hierarchy');
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.categories)) return res.categories;
    const tree = res?.hierarchy || {};
    const megaMap: Record<string, { total_cards: number; due_cards: number; subs: Record<string, any> }> = {};
    for (const [lvl, megas] of Object.entries<any>(tree)) {
      for (const [megaName, subs] of Object.entries<any>(megas || {})) {
        const m = (megaMap[megaName] ||= { total_cards: 0, due_cards: 0, subs: {} });
        for (const [subName, counts] of Object.entries<any>(subs || {})) {
          const total = Number(counts?.total_count ?? 0);
          const vocab = Number(counts?.words_count ?? 0);
          const phrase = Number(counts?.phrases_count ?? 0);
          m.total_cards += total;
          const s = (m.subs[subName] ||= {
            name: subName,
            total_cards: 0,
            due_cards: 0,
            vocabulary_count: 0,
            phrase_count: 0,
            phrasal_idiom_count: 0,
            cefr_levels: [],
          });
          s.total_cards += total;
          s.vocabulary_count += vocab;
          s.phrase_count += phrase;
          s.phrasal_idiom_count += Number(counts?.phrasal_idiom_count ?? 0);
          if (!s.cefr_levels.includes(lvl)) s.cefr_levels.push(lvl);
        }
      }
    }
    return Object.entries(megaMap).map(([mega_category, v]) => ({
      mega_category,
      total_cards: v.total_cards,
      due_cards: v.due_cards,
      subcategories: Object.values(v.subs),
    }));
  }

  public async getPaginatedDue(params: {
    limit?: number;
    cardTypeFilter?: string;
    subCategories?: string[];
    customDeckId?: string;
    onlyDue?: boolean;
    requireImage?: boolean;
    excludeIds?: string[];
  } = {}): Promise<PaginatedDueResponse & { cards: Flashcard[] }> {
    const qs = new URLSearchParams();
    if (params.limit !== undefined) qs.append('limit', String(params.limit));
    if (params.cardTypeFilter && params.cardTypeFilter !== 'ALL') {
      qs.append('card_type_filter', params.cardTypeFilter === 'VOCABULARY' ? 'WORDS' : params.cardTypeFilter);
    }
    if (params.subCategories && params.subCategories.length > 0) {
      qs.append('sub_categories', params.subCategories.join(','));
    }
    if (params.customDeckId) qs.append('custom_deck_id', params.customDeckId);
    if (params.onlyDue !== undefined) qs.append('only_due', String(params.onlyDue));
    if (params.requireImage !== undefined) qs.append('require_image', String(params.requireImage));
    if (params.excludeIds && params.excludeIds.length > 0) {
      qs.append('exclude_ids', params.excludeIds.join(','));
    }

    const res = await apiClient.get<PaginatedDueResponse>(`/reviews/due${qs.toString() ? `?${qs.toString()}` : ''}`);
    return {
      ...res,
      cards: Array.isArray(res?.cards) ? res.cards.map(transformFlashcardFromBackend) : [],
    };
  }

  public async listCustomDecks(): Promise<CustomDeckItem[]> {
    const res = await apiClient.get<CustomDeckItem[]>('/flashcards/custom-decks');
    return Array.isArray(res) ? res : [];
  }

  public async createCustomDeck(payload: {
    custom_name: string;
    subcategories: string[];
    filter_type: string;
    excluded_card_ids: string[];
  }): Promise<CustomDeckItem> {
    return apiClient.post<CustomDeckItem>('/flashcards/custom-decks', payload);
  }

  public async deleteCustomDeck(deckId: string): Promise<void> {
    await apiClient.delete(`/flashcards/custom-decks/${deckId}`);
  }

  public async updateCustomPhoto(cardId: string, customLocalImageUrl: string | null): Promise<Flashcard> {
    const res = await apiClient.patch(`/flashcards/${cardId}/custom-photo`, {
      custom_local_image_url: customLocalImageUrl,
    });
    return transformFlashcardFromBackend(res);
  }

  public async listArchivedCards(): Promise<ArchivedCardsResponse> {
    const res = await apiClient.get<any>('/flashcards/archived');
    return {
      total_archived: Number(res?.total_archived ?? 0),
      by_subcategory: Array.isArray(res?.by_subcategory) ? res.by_subcategory : [],
      cards: Array.isArray(res?.cards) ? res.cards.map(transformFlashcardFromBackend) : [],
    };
  }

  public async archiveCard(cardId: string): Promise<Flashcard> {
    const res = await apiClient.post(`/flashcards/${cardId}/archive`);
    return transformFlashcardFromBackend(res);
  }

  public async unarchiveCard(cardId: string): Promise<Flashcard> {
    const res = await apiClient.post(`/flashcards/${cardId}/unarchive`);
    return transformFlashcardFromBackend(res);
  }

  public async bulkUnarchiveCards(payload: {
    card_ids?: string[];
    sub_category?: string;
  } = {}): Promise<{ unarchived_count: number }> {
    return apiClient.post<{ unarchived_count: number }>('/flashcards/archived/bulk-unarchive', payload);
  }
}

export const flashcardApiService = new FlashcardApiService();
