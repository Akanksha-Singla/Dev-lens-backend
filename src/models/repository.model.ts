export interface CreateRepositoryInput {
  userId: number,
  githubRepoId: number,
  name: string,
  fullName: string,
  url: string,
  defaultBranch: string,
  createdAt: string,
  updatedAt: string
}

export interface RepositoryResponse {
    id: number;
    user_id: number;
    github_repo_id: number;
    name: string;
    full_name: string;
    url: string;
    default_branch: string;
    last_indexed_at: Date | null;
    created_at: Date;
    updated_at: Date;
    status: string;
}