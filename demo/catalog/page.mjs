import {mountCatalog} from './controller.mjs';
import {offerDraft} from './handoff.mjs';

mountCatalog(document,{useDraft:offerDraft});
