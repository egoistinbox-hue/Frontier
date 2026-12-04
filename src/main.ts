/*============================================================================================================================================
                                                               MAIN.TS
============================================================================================================================================*/
// 🚀 Entry point: boots the SolidArc workspace.

import './styles.css';
import { SolidArcApp } from './ui/app';

const app = new SolidArcApp();
(window as unknown as { solidarc: SolidArcApp }).solidarc = app;
