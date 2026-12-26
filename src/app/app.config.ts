import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { TitleStrategy, provideRouter } from '@angular/router';
import { provideMissingTranslationHandler, provideTranslateService } from '@ngx-translate/core';

import { routes } from './app.routes';
import { languageInterceptor } from './i18n/language.interceptor';
import { LogMissingTranslation } from './i18n/language.service';
import { TranslatedTitleStrategy } from './i18n/title.strategy';
import { authInterceptor } from './shared/interceptors/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideTranslateService({ missingTranslationHandler: provideMissingTranslationHandler(LogMissingTranslation) }),
    { provide: TitleStrategy, useClass: TranslatedTitleStrategy },
    // languageInterceptor đứng trước: request gửi lại sau khi đổi token vẫn mang ngôn ngữ
    provideHttpClient(withInterceptors([languageInterceptor, authInterceptor])),
  ],
};
