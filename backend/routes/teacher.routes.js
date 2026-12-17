import { Router } from 'express';
import {
  getTeacherOverview,
  getMyClasses,
  getAttendanceForClass,
  saveAttendance,
  getExaminations,
  getExamRoster,
  saveMarks,
  listHomework,
  createHomework,
  updateHomework,
  deleteHomework,
  listNotices,
  listEvents,
  getMyProfile,
  listMessages,
  sendMessage,
  listColleagues,
} from '../controllers/teacher.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();

// Every route below is available to teachers (and admins, who may also use them).
router.use(requireAuth);
router.use(requireRole('teacher', 'super_admin', 'school_admin', 'head_teacher'));

router.get('/overview', getTeacherOverview);
router.get('/classes', getMyClasses);
router.get('/attendance', getAttendanceForClass);
router.post('/attendance', saveAttendance);
router.get('/examinations', getExaminations);
router.get('/marks', getExamRoster);
router.post('/marks', saveMarks);
router.get('/homework', listHomework);
router.post('/homework', createHomework);
router.put('/homework/:id', updateHomework);
router.delete('/homework/:id', deleteHomework);
router.get('/notices', listNotices);
router.get('/events', listEvents);
router.get('/profile', getMyProfile);
router.get('/colleagues', listColleagues);
router.get('/messages', listMessages);
router.post('/messages', sendMessage);

export default router;
