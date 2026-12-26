import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Project, ProjectService } from '../../../shared/services/project.service';
import { ProjectCardComponent } from '../project-card/project-card.component';
import { SITE_INFO } from '../site-info';
import { SkillsSectionComponent } from '../skills-section/skills-section.component';
import { ExperienceSectionComponent } from '../experience-section/experience-section.component';

@Component({
  selector: 'app-home',
  imports: [RouterLink, TranslatePipe, ProjectCardComponent, SkillsSectionComponent, ExperienceSectionComponent],
  templateUrl: './home.component.html',
})
export class HomeComponent implements OnInit {
  private readonly service = inject(ProjectService);
  readonly loading = signal(true);
  readonly error = signal(false);
  readonly featured = signal<Project[]>([]);

  ngOnInit() {
    this.load();
  }

  async load() {
    this.loading.set(true);
    this.error.set(false);
    try {
      const list = await this.service.getPublished();
      this.featured.set(list.slice(0, SITE_INFO.featuredCount));
    } catch {
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }
}
