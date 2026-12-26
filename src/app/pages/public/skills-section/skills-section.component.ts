import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { UiTextPipe } from '../../../i18n/ui-text';
import { Skill, SkillService, skillLevelLabel } from '../../../shared/services/skill.service';

export interface SkillGroup {
  name: string;
  skills: Skill[];
}

const OTHER_GROUP = 'Khác';

/**
 * Gom theo nhóm, giữ thứ tự server trả: nhóm gặp trước đứng trước.
 * Kỹ năng chưa có nhóm gom vào "Khác" và nhóm này luôn đứng cuối
 * (nếu có nhóm tự đặt tên "Khác" thì gộp chung, cũng đứng cuối).
 */
export function groupSkills(skills: Skill[]): SkillGroup[] {
  const groups = new Map<string, Skill[]>();
  const other: Skill[] = [];
  for (const s of skills) {
    const name = (s.category ?? '').trim();
    if (!name || name === OTHER_GROUP) {
      other.push(s);
      continue;
    }
    const list = groups.get(name);
    if (list) list.push(s);
    else groups.set(name, [s]);
  }
  const result = [...groups].map(([name, list]) => ({ name, skills: list }));
  if (other.length) result.push({ name: OTHER_GROUP, skills: other });
  return result;
}

@Component({
  selector: 'app-skills-section',
  imports: [UiTextPipe],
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
