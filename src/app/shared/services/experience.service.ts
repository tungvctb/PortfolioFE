import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Experience {
  id: string;
  /** 1 Làm việc, 2 Học tập. */
  type: number;
  title: string;
  organization: string;
  description: string;
  /** Dạng "yyyy-MM-dd". */
  startDate: string;
  /** Dạng "yyyy-MM-dd", null = đang làm. */
  endDate: string | null;
  isPublished: boolean;
  createdAt: string;
}

/** Thêm và sửa dùng chung: PUT gửi đủ mọi trường, endDate null = đang làm. */
export type ExperienceInput = Pick<
  Experience,
  'type' | 'title' | 'organization' | 'description' | 'startDate' | 'endDate' | 'isPublished'
>;

export const EXPERIENCE_TYPES: { value: number; label: string }[] = [
  { value: 1, label: 'Làm việc' },
  { value: 2, label: 'Học tập' },
];

export function experienceTypeLabel(type: number): string {
  return EXPERIENCE_TYPES.find((t) => t.value === type)?.label ?? `Loại ${type}`;
}

/** "2022-03-01" thành "03/2022". Tách chuỗi, không dùng Date để khỏi lệch ngày theo múi giờ. */
export function monthYear(date: string): string {
  const [year, month] = date.split('-');
  return year && month ? `${month}/${year}` : date;
}

/** "03/2022 – nay" hoặc "03/2022 – 06/2025". */
export function experiencePeriod(e: Pick<Experience, 'startDate' | 'endDate'>): string {
  return `${monthYear(e.startDate)} – ${e.endDate ? monthYear(e.endDate) : 'nay'}`;
}

const EXPERIENCES_URL = `${environment.apiUrl}/experiences`;

@Injectable({ providedIn: 'root' })
export class ExperienceService {
  private readonly http = inject(HttpClient);

  /** Trang quản lý: mọi kinh nghiệm kể cả mục ẩn (cần quyền experiences.read). */
  getAll(): Promise<Experience[]> {
    return firstValueFrom(this.http.get<Experience[]>(`${EXPERIENCES_URL}/all`));
  }

  /** Công khai: chỉ kinh nghiệm đang hiện, đúng thứ tự server trả. */
  getPublished(): Promise<Experience[]> {
    return firstValueFrom(this.http.get<Experience[]>(EXPERIENCES_URL));
  }

  create(input: ExperienceInput): Promise<Experience> {
    return firstValueFrom(this.http.post<Experience>(EXPERIENCES_URL, input));
  }

  update(id: string, input: ExperienceInput): Promise<Experience> {
    return firstValueFrom(this.http.put<Experience>(`${EXPERIENCES_URL}/${encodeURIComponent(id)}`, input));
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${EXPERIENCES_URL}/${encodeURIComponent(id)}`));
  }
}
