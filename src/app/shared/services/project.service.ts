import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Project {
  id: string;
  title: string;
  description: string;
  githubUrl: string;
  demoUrl: string;
  technologies: string[];
  sortOrder: number;
  isPublished: boolean;
  createdAt: string;
}

export type ProjectInput = Pick<
  Project,
  'title' | 'description' | 'githubUrl' | 'demoUrl' | 'technologies' | 'sortOrder' | 'isPublished'
>;

const PROJECTS_URL = `${environment.apiUrl}/projects`;

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly http = inject(HttpClient);

  /** Trang quản lý: mọi project kể cả nháp (cần quyền projects.read). */
  getAll(): Promise<Project[]> {
    return firstValueFrom(this.http.get<Project[]>(`${PROJECTS_URL}/admin`));
  }

  /** Công khai: chỉ project đang hiện. */
  getPublished(): Promise<Project[]> {
    return firstValueFrom(this.http.get<Project[]>(PROJECTS_URL));
  }

  /** Công khai: một project đang hiện. 404 nếu không có hoặc đang nháp. */
  getById(id: string): Promise<Project> {
    return firstValueFrom(this.http.get<Project>(`${PROJECTS_URL}/${encodeURIComponent(id)}`));
  }

  create(input: ProjectInput): Promise<Project> {
    return firstValueFrom(this.http.post<Project>(PROJECTS_URL, input));
  }

  update(id: string, input: ProjectInput): Promise<Project> {
    return firstValueFrom(this.http.put<Project>(`${PROJECTS_URL}/${id}`, input));
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${PROJECTS_URL}/${id}`));
  }
}
