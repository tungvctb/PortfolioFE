import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UiTextPipe } from '../../../i18n/ui-text';
import { Skill, SkillService, skillLevelLabel } from '../../../shared/services/skill.service';

export interface SkillGroup {
  /** null: nhóm gom các kỹ năng chưa có nhóm. */
  category: string | null;
  skills: Skill[];
}

// Tên nhóm admin có thể tự nhập, chỉ để so. Chữ hiện ra lấy từ file dịch
const OTHER_CATEGORY = 'Khác'; // i18n-ignore: dữ liệu trong DB, không phải chữ của giao diện

/**
 * Gom theo nhóm, giữ thứ tự server trả: nhóm gặp trước đứng trước.
 * Kỹ năng chưa có nhóm gom vào một nhóm luôn đứng cuối
 * (nếu có nhóm tự đặt tên "Khác" thì gộp chung vào đó).
 */
export function groupSkills(skills: Skill[]): SkillGroup[] {
  const groups = new Map<string, Skill[]>();
  const other: Skill[] = [];
  for (const s of skills) {
    const category = (s.category ?? '').trim();
    if (!category || category === OTHER_CATEGORY) {
      other.push(s);
      continue;
    }
    const list = groups.get(category);
    if (list) list.push(s);
    else groups.set(category, [s]);
  }
  const result: SkillGroup[] = [...groups].map(([category, list]) => ({ category, skills: list }));
  if (other.length) result.push({ category: null, skills: other });
  return result;
}

@Component({
  selector: 'app-skills-section',
  imports: [TranslatePipe, UiTextPipe],
  templateUrl: './skills-section.component.html',
})
export class SkillsSectionComponent implements OnInit {
  private readonly service = inject(SkillService);
  readonly loading = signal(true);
  readonly error = signal(false);
  readonly skills = signal<Skill[]>([]);
  readonly groups = computed(() => groupSkills(this.skills()));
  readonly levelLabel = skillLevelLabel;
  readonly levelSteps = [1, 2, 3];

  ngOnInit() {
    this.load();
  }

  async load() {
    this.loading.set(true);
    this.error.set(false);
    try {
      this.skills.set(await this.service.getPublished());
    } catch {
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }
}
