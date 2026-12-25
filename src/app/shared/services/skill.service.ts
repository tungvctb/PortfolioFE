import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Skill {
  id: string;
  name: string;
  /** Nhóm, chuỗi rỗng = chưa có nhóm. */
  category: string;
  /** 1 Cơ bản, 2 Làm được việc, 3 Thành thạo. */
  level: number;
  sortOrder: number;
  isPublished: boolean;
  createdAt: string;
}

/** Thêm và sửa dùng chung: PUT gửi đủ mọi trường. */
export type SkillInput = Pick<Skill, 'name' | 'category' | 'level' | 'sortOrder' | 'isPublished'>;

export const SKILL_LEVELS: { value: number; label: string }[] = [
  { value: 1, label: 'Cơ bản' },
  { value: 2, label: 'Làm được việc' },
  { value: 3, label: 'Thành thạo' },
];

export function skillLevelLabel(level: number): string {
  return SKILL_LEVELS.find((l) => l.value === level)?.label ?? `Mức ${level}`;
}

const SKILLS_URL = `${environment.apiUrl}/skills`;

@Injectable({ providedIn: 'root' })
export class SkillService {
  private readonly http = inject(HttpClient);

  /** Trang quản lý: mọi kỹ năng kể cả mục ẩn (cần quyền skills.read). */
  getAll(): Promise<Skill[]> {
    return firstValueFrom(this.http.get<Skill[]>(`${SKILLS_URL}/all`));
  }

  /** Công khai: chỉ kỹ năng đang hiện, đúng thứ tự server trả. */
  getPublished(): Promise<Skill[]> {
    return firstValueFrom(this.http.get<Skill[]>(SKILLS_URL));
  }

  create(input: SkillInput): Promise<Skill> {
    return firstValueFrom(this.http.post<Skill>(SKILLS_URL, input));
  }

  update(id: string, input: SkillInput): Promise<Skill> {
    return firstValueFrom(this.http.put<Skill>(`${SKILLS_URL}/${encodeURIComponent(id)}`, input));
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${SKILLS_URL}/${encodeURIComponent(id)}`));
  }
}
