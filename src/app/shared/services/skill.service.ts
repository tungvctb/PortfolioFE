import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { TextKey, UiText } from '../../i18n/ui-text';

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

export const SKILL_LEVELS: { value: number; labelKey: TextKey }[] = [
  { value: 1, labelKey: 'common.skillLevel.basic' },
  { value: 2, labelKey: 'common.skillLevel.working' },
  { value: 3, labelKey: 'common.skillLevel.proficient' },
];

export function skillLevelLabel(level: number): UiText {
  const key = SKILL_LEVELS.find((l) => l.value === level)?.labelKey;
  return key ? { key } : { key: 'common.skillLevel.other', params: { level } };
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
