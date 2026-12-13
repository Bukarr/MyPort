import type {
  CertificateItem,
  GraphicDesignPiece,
  TechProjectItem,
} from '../data/portfolioData';

export interface AdminSessionState {
  authenticated: boolean;
  needsSetup: boolean;
  adminEmail: string;
}

export interface SaveDesignPayload {
  title: string;
  description: string;
  categoryLabel: string;
  format?: string;
  imageDataUrl?: string;
  width?: number;
  height?: number;
  byteSize?: number;
}

export interface SaveCertificatePayload {
  title: string;
  issuer: string;
  issueDate: string;
  kind: string;
  detail: string;
  credentialUrl?: string;
  format?: string;
  imageDataUrl?: string;
  width?: number;
  height?: number;
  byteSize?: number;
}

export interface SaveProjectImagePayload {
  id?: string;
  existingUrl?: string;
  imageDataUrl?: string;
  alt?: string;
  caption?: string;
  width?: number;
  height?: number;
  byteSize?: number;
  format?: string;
  isPrimary: boolean;
}

export interface SaveProjectPayload {
  title: string;
  tagline: string;
  categoryLabel: string;
  role: string;
  overview: string;
  architectureNote?: string;
  technologies: string[];
  highlights: string[];
  diagramVariant:
    | 'systems-blueprint'
    | 'typography-grid'
    | 'curriculum-architecture';
  images: SaveProjectImagePayload[];
  liveUrl?: string;
  repoUrl?: string;
}

async function parseErrorMessage(
  response: Response,
  fallback: string
): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    if (data?.error && typeof data.error === 'string') {
      return data.error;
    }
  } catch {
    // Ignore non-JSON body
  }
  return fallback;
}

function adminMutationHeaders(): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'X-Requested-With': 'bukarr-admin',
  };
}

// ---------------------------------------------------------------------------
// Public Portfolio Fetchers
// ---------------------------------------------------------------------------
export async function fetchDesigns(): Promise<GraphicDesignPiece[]> {
  const response = await fetch('/api/designs', { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Could not load design projects.')
    );
  }
  const payload = (await response.json()) as { items?: GraphicDesignPiece[] };
  return Array.isArray(payload.items) ? payload.items : [];
}

export async function fetchCertificates(): Promise<CertificateItem[]> {
  const response = await fetch('/api/certificates', { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Could not load certificates.')
    );
  }
  const payload = (await response.json()) as { items?: CertificateItem[] };
  return Array.isArray(payload.items) ? payload.items : [];
}

export async function fetchProjects(): Promise<TechProjectItem[]> {
  const response = await fetch('/api/projects', { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Could not load tech projects.')
    );
  }
  const payload = (await response.json()) as { items?: TechProjectItem[] };
  return Array.isArray(payload.items) ? payload.items : [];
}

// ---------------------------------------------------------------------------
// Private Administrator Authentication
// ---------------------------------------------------------------------------
export async function fetchAdminSession(): Promise<AdminSessionState> {
  const response = await fetch('/api/admin/session', {
    cache: 'no-store',
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Unable to verify admin session.')
    );
  }
  return (await response.json()) as AdminSessionState;
}

export async function setupAdminPassword(
  password: string,
  confirmPassword: string
): Promise<AdminSessionState> {
  const response = await fetch('/api/admin/setup', {
    method: 'POST',
    credentials: 'include',
    headers: adminMutationHeaders(),
    body: JSON.stringify({ password, confirmPassword }),
  });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Failed to set administrator password.')
    );
  }
  return (await response.json()) as AdminSessionState;
}

export async function loginAdmin(password: string): Promise<AdminSessionState> {
  const response = await fetch('/api/admin/login', {
    method: 'POST',
    credentials: 'include',
    headers: adminMutationHeaders(),
    body: JSON.stringify({ password }),
  });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Invalid administrator credentials.')
    );
  }
  return (await response.json()) as AdminSessionState;
}

export async function logoutAdmin(): Promise<void> {
  const response = await fetch('/api/admin/logout', {
    method: 'POST',
    credentials: 'include',
    headers: adminMutationHeaders(),
  });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Unable to log out cleanly.')
    );
  }
}

// ---------------------------------------------------------------------------
// Admin-Protected CMS Mutations
// ---------------------------------------------------------------------------
export async function createAdminDesign(
  payload: SaveDesignPayload
): Promise<GraphicDesignPiece> {
  const response = await fetch('/api/admin/designs', {
    method: 'POST',
    credentials: 'include',
    headers: adminMutationHeaders(),
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Failed to publish design project.')
    );
  }
  const data = (await response.json()) as { item: GraphicDesignPiece };
  return data.item;
}

export async function updateAdminDesign(
  id: string,
  payload: SaveDesignPayload
): Promise<GraphicDesignPiece> {
  const response = await fetch(`/api/admin/designs/${encodeURIComponent(id)}`, {
    method: 'PUT',
    credentials: 'include',
    headers: adminMutationHeaders(),
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Failed to update design project.')
    );
  }
  const data = (await response.json()) as { item: GraphicDesignPiece };
  return data.item;
}

export async function deleteAdminDesign(id: string): Promise<void> {
  const response = await fetch(`/api/admin/designs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: adminMutationHeaders(),
  });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Failed to delete design project.')
    );
  }
}

export async function createAdminCertificate(
  payload: SaveCertificatePayload
): Promise<CertificateItem> {
  const response = await fetch('/api/admin/certificates', {
    method: 'POST',
    credentials: 'include',
    headers: adminMutationHeaders(),
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Failed to publish certificate.')
    );
  }
  const data = (await response.json()) as { item: CertificateItem };
  return data.item;
}

export async function updateAdminCertificate(
  id: string,
  payload: SaveCertificatePayload
): Promise<CertificateItem> {
  const response = await fetch(
    `/api/admin/certificates/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      credentials: 'include',
      headers: adminMutationHeaders(),
      body: JSON.stringify(payload),
    }
  );
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Failed to update certificate.')
    );
  }
  const data = (await response.json()) as { item: CertificateItem };
  return data.item;
}

export async function deleteAdminCertificate(id: string): Promise<void> {
  const response = await fetch(
    `/api/admin/certificates/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      credentials: 'include',
      headers: adminMutationHeaders(),
    }
  );
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Failed to delete certificate.')
    );
  }
}

export async function createAdminProject(
  payload: SaveProjectPayload
): Promise<TechProjectItem> {
  const response = await fetch('/api/admin/projects', {
    method: 'POST',
    credentials: 'include',
    headers: adminMutationHeaders(),
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Failed to publish tech project.')
    );
  }
  const data = (await response.json()) as { item: TechProjectItem };
  return data.item;
}

export async function updateAdminProject(
  id: string,
  payload: SaveProjectPayload
): Promise<TechProjectItem> {
  const response = await fetch(
    `/api/admin/projects/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      credentials: 'include',
      headers: adminMutationHeaders(),
      body: JSON.stringify(payload),
    }
  );
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Failed to update tech project.')
    );
  }
  const data = (await response.json()) as { item: TechProjectItem };
  return data.item;
}

export async function deleteAdminProject(id: string): Promise<void> {
  const response = await fetch(
    `/api/admin/projects/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      credentials: 'include',
      headers: adminMutationHeaders(),
    }
  );
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Failed to delete tech project.')
    );
  }
}
