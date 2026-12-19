import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Project {
  id: string;
  title: string;
  description: string;
  githubUrl: string;
  createdAt: string;
}

export type ProjectInput = Pick<Project, 'title' | 'description' | 'githubUrl'>;

const PROJECTS_URL = `${environment.apiUrl}/projects`;

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly http = inject(HttpClient);

  getAll(): Promise<Project[]> {
    return firstValueFrom(this.http.get<Project[]>(PROJECTS_URL));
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
