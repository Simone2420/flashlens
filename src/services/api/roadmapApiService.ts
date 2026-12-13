import { apiClient } from './apiClient';
import { RoadmapNode, Sublesson, SublessonQuestionItem } from '../../types';
import {
  transformQuestionFromBackend,
  transformRoadmapNodeFromBackend,
  transformSublessonFromBackend,
} from './transformers';

export interface SubmitSublessonResult {
  sublessonId: string;
  isCompleted: boolean;
  score: number;
  xpEarned: number;
  starsEarned: number;
  nodeCompleted: boolean;
  unlockedNextNodes: string[];
}

export interface NodeTestOutResponse {
  nodeId: string;
  nodeTitle: string;
  cefrLevel: string;
  passThreshold: number;
  questions: SublessonQuestionItem[];
}

export interface NodeTestOutSubmitResponse {
  nodeId: string;
  passed: boolean;
  score: number;
  correctCount: number;
  totalQuestions: number;
  xpEarned: number;
  unlockedNextNodes: string[];
}

export interface MistakeReviewSessionResponse {
  totalPending: number;
  nodeId?: string;
  questions: SublessonQuestionItem[];
}

export interface MistakeReviewSubmitResponse {
  reviewedCount: number;
  correctCount: number;
  masteredCount: number;
  remainingPending: number;
  xpEarned: number;
  lifeRestored: boolean;
}

class RoadmapApiService {
  /**
   * Obtiene el árbol completo de la ruta pedagógica DAG con estado de bloqueo y estrellas
   */
  public async getTree(slug: string = 'general-english-a1-a2'): Promise<{
    pathId: string;
    slug: string;
    title: string;
    targetLevel: string;
    nodes: RoadmapNode[];
  }> {
    const res = await apiClient.get(`/roadmap/tree?slug=${encodeURIComponent(slug)}`);
    const rawNodes = Array.isArray(res?.nodes) ? res.nodes : [];
    const nodes = rawNodes.map(transformRoadmapNodeFromBackend);

    return {
      pathId: res?.path_id || '',
      slug: res?.slug || slug,
      title: res?.title || '',
      targetLevel: res?.target_level || '',
      nodes,
    };
  }

  /**
   * Obtiene las sublecciones filtradas por el ritmo del estudiante de un nodo específico
   */
  public async getNodeSublessons(nodeId: string): Promise<Sublesson[]> {
    const res = await apiClient.get(`/roadmap/nodes/${nodeId}/sublessons`);
    return Array.isArray(res) ? res.map(transformSublessonFromBackend) : [];
  }

  /**
   * Obtiene el detalle de una sublección con teoría intercalada y preguntas
   */
  public async getSublessonDetail(sublessonId: string): Promise<Sublesson> {
    const res = await apiClient.get(`/roadmap/sublessons/${sublessonId}`);
    return transformSublessonFromBackend(res);
  }

  /**
   * Envía los resultados de una lección para sumar XP y desbloquear los siguientes nodos del DAG
   */
  public async submitSublesson(
    sublessonId: string,
    score: number,
    correctCount: number = 0,
    totalQuestions: number = 0,
    wrongQuestionIds: string[] = []
  ): Promise<SubmitSublessonResult> {
    const validWrongIds = wrongQuestionIds.filter(id => typeof id === 'string' && id.length > 20);
    const res = await apiClient.post(`/roadmap/sublessons/${sublessonId}/submit`, {
      score: Math.max(0, Math.min(100, score)),
      correct_answers_count: correctCount,
      total_questions: totalQuestions,
      wrong_question_ids: validWrongIds,
    });

    return {
      sublessonId: String(res.sublesson_id || sublessonId),
      isCompleted: Boolean(res.is_completed),
      score: Number(res.score ?? score),
      xpEarned: Number(res.xp_earned ?? 20),
      starsEarned: Number(res.stars_earned ?? 0),
      nodeCompleted: Boolean(res.node_completed),
      unlockedNextNodes: Array.isArray(res.unlocked_next_nodes) ? res.unlocked_next_nodes : [],
    };
  }

  public async getNodeTestOut(nodeId: string): Promise<NodeTestOutResponse> {
    const res = await apiClient.get(`/roadmap/nodes/${nodeId}/test-out`);
    return {
      nodeId: String(res?.node_id || nodeId),
      nodeTitle: String(res?.node_title || ''),
      cefrLevel: String(res?.cefr_level || 'A1'),
      passThreshold: Number(res?.pass_threshold ?? 80),
      questions: Array.isArray(res?.questions) ? res.questions.map(transformQuestionFromBackend) : [],
    };
  }

  public async submitNodeTestOut(
    nodeId: string,
    answers: { questionId: string; userAnswer: any }[],
    score?: number
  ): Promise<NodeTestOutSubmitResponse> {
    const res = await apiClient.post(`/roadmap/nodes/${nodeId}/test-out/submit`, {
      answers: answers.map(a => ({ question_id: a.questionId, user_answer: a.userAnswer })),
      score,
    });
    return {
      nodeId: String(res?.node_id || nodeId),
      passed: Boolean(res?.passed),
      score: Number(res?.score ?? score ?? 0),
      correctCount: Number(res?.correct_count ?? 0),
      totalQuestions: Number(res?.total_questions ?? answers.length),
      xpEarned: Number(res?.xp_earned ?? 0),
      unlockedNextNodes: Array.isArray(res?.unlocked_next_nodes) ? res.unlocked_next_nodes : [],
    };
  }

  public async getMistakeReview(nodeId?: string, limit: number = 8): Promise<MistakeReviewSessionResponse> {
    const qs = new URLSearchParams();
    if (nodeId) qs.set('node_id', nodeId);
    qs.set('limit', String(limit));
    const res = await apiClient.get(`/roadmap/review/mistakes?${qs.toString()}`);
    return {
      totalPending: Number(res?.total_pending ?? 0),
      nodeId: res?.node_id || nodeId,
      questions: Array.isArray(res?.questions) ? res.questions.map(transformQuestionFromBackend) : [],
    };
  }

  public async submitMistakeReview(
    answers: { questionId: string; userAnswer?: any; isCorrect?: boolean }[]
  ): Promise<MistakeReviewSubmitResponse> {
    const res = await apiClient.post('/roadmap/review/mistakes/submit', {
      answers: answers.map(a => ({
        question_id: a.questionId,
        user_answer: a.userAnswer,
        is_correct: a.isCorrect,
      })),
    });
    return {
      reviewedCount: Number(res?.reviewed_count ?? 0),
      correctCount: Number(res?.correct_count ?? 0),
      masteredCount: Number(res?.mastered_count ?? 0),
      remainingPending: Number(res?.remaining_pending ?? 0),
      xpEarned: Number(res?.xp_earned ?? 0),
      lifeRestored: Boolean(res?.life_restored),
    };
  }
  public async saveSublessonPhrases(
    sublessonId: string,
    phrases: { target_word: string; native_translation: string; context_sentence?: string }[]
  ): Promise<{ saved_count: number; skipped_duplicates: number }> {
    return apiClient.post(`/roadmap/sublessons/${sublessonId}/save-phrases`, {
      phrases,
    });
  }
}

export const roadmapApiService = new RoadmapApiService();
