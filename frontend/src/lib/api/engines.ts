import apiClient from "./client";

// ═══ Types ═══

export interface ScoutRequest {
  target_role: string;
  location?: string;
}

export interface InternshipListing {
  title: string;
  url: string;
  source: string;
  match_score: number;
  matching_skills: string[];
  missing_skills: string[];
  experience_relevance: string;
  match_summary: string;
}

export interface ScoutResponse {
  status: string;
  total_found: number;
  listings: InternshipListing[];
  skill_gaps: [string, number][];
}

export interface ApplyRequest {
  job_description: string;
  company: string;
  role_title: string;
}

export interface ATSScore {
  total_score: number;
  keyword_score: number;
  format_score: number;
  verb_score: number;
  quantification_score: number;
  matched_keywords: string[];
  missing_keywords: string[];
  format_checks?: Record<string, boolean>;
}

export interface ApplyResponse {
  status: string;
  company: string;
  role: string;
  before_ats: ATSScore;
  after_ats: ATSScore;
  improvement: number;
  saved_files: {
    tailored_resume: string;
    ats_report: string;
    cover_letter: string;
    cold_email: string;
    linkedin: string;
  };
}

export interface PrepareRequest {
  job_description: string;
  company: string;
  role_title: string;
  days?: number;
}

export interface PrepareResponse {
  status: string;
  company: string;
  role: string;
  days: number;
  files_generated: string[];
  saved_files: Record<string, string>;
}

export interface DashboardStats {
  user: {
    name: string;
    email: string;
  };
  stats: {
    total_applications: number;
    total_scout_sessions: number;
    total_prep_sessions: number;
    avg_ats_improvement: number;
    api_keys_configured: number;
  };
}

export interface APIKeyInfo {
  provider: string;
  is_active: boolean;
  created_at: string;
}

export interface WorkspaceFile {
  filepath: string;
  type: string;
  content: string;
}

export interface WorkspaceTree {
  file_count: number;
  files: string[];
}

export interface ParsedResume {
  name?: string;
  email?: string;
  phone?: string;
  skills?: Record<string, string[]>;
  education?: Array<{
    institution?: string;
    degree?: string;
    field?: string;
    dates?: string;
  }>;
  experience?: Array<{
    company?: string;
    title?: string;
    dates?: string;
    description?: string;
  }>;
  raw_text?: string;
  parse_failed?: boolean;
}

// ═══ Helper: Extract relative filepath from absolute path ═══

function toRelativePath(filepath: string): string {
  if (!filepath) return filepath;

  // Remove absolute workspace path prefixes
  // Backend may return: /Users/.../workspace/users/uuid/file.md
  // or: /Users/.../workspace/file.md
  // We need just: file.md or tailored_resumes/file.md

  // Pattern 1: Contains /workspace/users/<uuid>/
  const userMatch = filepath.match(/\/workspace\/users\/[^/]+\/(.+)$/);
  if (userMatch) return userMatch[1];

  // Pattern 2: Contains /workspace/
  const wsMatch = filepath.match(/\/workspace\/(.+)$/);
  if (wsMatch) return wsMatch[1];

  // Pattern 3: Already relative or starts with known dirs
  if (filepath.startsWith("/")) {
    // Strip leading slash
    return filepath.replace(/^\/+/, "");
  }

  return filepath;
}

// ═══ API Functions ═══

export interface TrackedApplication {
  id: string;
  company: string;
  role: string;
  job_url: string | null;
  status: "tailored" | "applied" | "interviewing" | "offered" | "rejected";
  ats_before: number | null;
  ats_after: number | null;
  ats_improvement: number | null;
  notes: string | null;
  applied_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface TrackerResponse {
  total: number;
  applications: TrackedApplication[];
}

export const enginesApi = {
  // Dashboard
  getDashboard: async (): Promise<DashboardStats> => {
    const response = await apiClient.get<DashboardStats>("/dashboard");
    return response.data;
  },

  // Resume
  uploadResume: async (file: File): Promise<{ message: string; resume_id: string; filename: string; parsed: ParsedResume }> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post("/upload-resume", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },

  getParsedResume: async (): Promise<ParsedResume> => {
    const response = await apiClient.get<ParsedResume>("/resume/parsed");
    return response.data;
  },

  // Scout Engine
  scout: async (data: ScoutRequest): Promise<ScoutResponse> => {
    const response = await apiClient.post<ScoutResponse>("/engine/scout", data);
    return response.data;
  },

  // Apply Engine
  apply: async (data: ApplyRequest): Promise<ApplyResponse> => {
    const response = await apiClient.post<ApplyResponse>("/engine/apply", data);
    const result = response.data;

    // Normalize saved_files paths to relative
    if (result.saved_files) {
      result.saved_files = {
        tailored_resume: toRelativePath(result.saved_files.tailored_resume),
        ats_report: toRelativePath(result.saved_files.ats_report),
        cover_letter: toRelativePath(result.saved_files.cover_letter),
        cold_email: toRelativePath(result.saved_files.cold_email),
        linkedin: toRelativePath(result.saved_files.linkedin),
      };
    }

    return result;
  },

  // Prepare Engine
  prepare: async (data: PrepareRequest): Promise<PrepareResponse> => {
    const response = await apiClient.post<PrepareResponse>("/engine/prepare", data);
    const result = response.data;

    // Normalize saved_files paths to relative
    if (result.saved_files) {
      const normalized: Record<string, string> = {};
      Object.entries(result.saved_files).forEach(([key, value]) => {
        normalized[key] = toRelativePath(value);
      });
      result.saved_files = normalized;
    }

    return result;
  },

  // Workspace
  getWorkspaceFile: async (filepath: string): Promise<WorkspaceFile> => {
    const relativePath = toRelativePath(filepath);
    const response = await apiClient.get<WorkspaceFile>(`/workspace/${relativePath}`);
    return response.data;
  },

  getWorkspaceTree: async (): Promise<WorkspaceTree> => {
    const response = await apiClient.get<WorkspaceTree>("/workspace-tree");
    const result = response.data;

    // Normalize file paths
    if (result.files) {
      result.files = result.files.map(toRelativePath);
    }

    return result;
  },

  // API Keys
  getApiKeys: async (): Promise<APIKeyInfo[]> => {
    const response = await apiClient.get<APIKeyInfo[]>("/settings/api-keys");
    return response.data;
  },

  saveApiKey: async (provider: string, apiKey: string): Promise<{ message: string; provider: string }> => {
    const response = await apiClient.post("/settings/api-keys", {
      provider,
      api_key: apiKey,
    });
    return response.data;
  },

  deleteApiKey: async (provider: string): Promise<{ message: string }> => {
    const response = await apiClient.delete(`/settings/api-keys/${provider}`);
    return response.data;
  },

  getTracker: async (): Promise<TrackerResponse> => {
    const response = await apiClient.get<TrackerResponse>("/tracker");
    return response.data;
  },

  updateTrackerApp: async (appId: string, data: { status?: string; notes?: string; job_url?: string }): Promise<{ message: string }> => {
    const response = await apiClient.put(`/tracker/${appId}`, data);
    return response.data;
  },

  deleteTrackerApp: async (appId: string): Promise<{ message: string }> => {
    const response = await apiClient.delete(`/tracker/${appId}`);
    return response.data;
  },

  downloadPdf: async (filepath: string, downloadFilename?: string): Promise<void> => {
    const relativePath = toRelativePath(filepath);
    const response = await apiClient.get(`/workspace/${relativePath}/pdf`, {
      responseType: "blob",
    });
    const blob = new Blob([response.data], { type: "application/pdf" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = downloadFilename || relativePath.split("/").pop()?.replace(".md", ".pdf") || "document.pdf";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  },
};
