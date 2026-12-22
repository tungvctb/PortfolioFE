import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Project, ProjectService } from '../../../shared/services/project.service';
import { ProjectCardComponent } from '../project-card/project-card.component';
import { SITE_INFO } from '../site-info';

@Component({
  selector: 'app-home',
  imports: [RouterLink, ProjectCardComponent],
  templateUrl: './home.component.html',
})
export class HomeComponent implements OnInit {
  private readonly service = inject(ProjectService);
  readonly info = SITE_INFO;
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
      this.featured.set(list.slice(0, this.info.featuredCount));
    } catch {
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }
}
