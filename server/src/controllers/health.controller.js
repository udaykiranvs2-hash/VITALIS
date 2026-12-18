import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { findUserById } from '../utils/fallbackStore.js';
import { buildSymptomAssessment, analyzeReportDocument, analyzeXrayImage, performLocalOCR } from '../services/ai.service.js';
import supabase from '../config/supabase.js';

const extractImageText = async (buffer) => {
  let preprocessedBuffer = buffer;
  try {
    const sharp = (await import('sharp')).default;
    preprocessedBuffer = await sharp(buffer)
      .flatten({ background: '#ffffff' })
      .greyscale()
      .normalize()
      .toBuffer();
  } catch (sharpErr) {
    console.warn('Image preprocessing notice:', sharpErr.message);
  }

  const tesseractBinary = process.env.TESSERACT_BINARY || 'C:\\PROGRA~1\\Tesseract-OCR\\tesseract.exe';
  if (fs.existsSync(tesseractBinary)) {
    const tempFilePath = path.join(os.tmpdir(), `temp_ocr_${Date.now()}_${crypto.randomUUID()}.png`);
    try {
      const tesseract = (await import('node-tesseract-ocr')).default;
      fs.writeFileSync(tempFilePath, preprocessedBuffer);
      const text = await tesseract.recognize(tempFilePath, {
        lang: 'eng',
        oem: 1,
        psm: 3,
        binary: tesseractBinary
      });
      if (text && text.trim()) {
        return text.trim();
      }
    } catch (ocrErr) {
      console.warn('Native Tesseract OCR notice:', ocrErr.message);
    } finally {
      if (fs.existsSync(tempFilePath)) {
        try {
          fs.unlinkSync(tempFilePath);
        } catch {
          // Ignore temp file cleanup errors
        }
      }
    }
  }

  return performLocalOCR(preprocessedBuffer);
};

export const analyzeReport = async (req, res) => {
  try {
    let reportType = req.body?.reportType;
    let reportName = req.body?.reportName;
    let fileName = req.body?.fileName;
    let fileText = req.body?.fileText || '';
    let buffer = null;
    let mimeType = '';
    let fileUrl = null;

    if (req.file) {
      fileName = req.file.originalname;
      mimeType = req.file.mimetype;
      buffer = req.file.buffer;
      if (!reportName) {
        reportName = req.file.originalname;
      }

      if (supabase) {
        try {
          const filePath = `${req.userId}/${Date.now()}-${fileName}`;
          const { error: uploadError } = await supabase.storage
            .from('medical_reports')
            .upload(filePath, buffer, {
              contentType: mimeType,
              upsert: false
            });

          if (uploadError) {
            console.warn('Supabase upload notice:', uploadError.message);
          } else {
            const { data: signedUrlData, error: signedUrlError } = await supabase.storage
              .from('medical_reports')
              .createSignedUrl(filePath, 7 * 24 * 60 * 60); // 7 days in seconds

            if (signedUrlError) {
              console.warn('Supabase signed URL notice:', signedUrlError.message);
            } else if (signedUrlData) {
              fileUrl = signedUrlData.signedUrl;
            }
          }
        } catch (uploadException) {
          console.warn('Supabase upload exception:', uploadException.message);
        }
      }

      if (mimeType === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf')) {
        try {
          const pdfParseModule = await import('pdf-parse');
          const PDFParse = pdfParseModule.PDFParse;
          const parser = new PDFParse({ data: buffer });
          const parsedPdf = await parser.getText();
          if (parsedPdf && parsedPdf.text) {
            fileText = parsedPdf.text;
          }
        } catch (pdfErr) {
          console.warn('PDF text extraction notice:', pdfErr.message);
        }
      } else if (mimeType.startsWith('text/') || fileName.toLowerCase().endsWith('.txt')) {
        fileText = buffer.toString('utf-8');
      } else if (mimeType.startsWith('image/') || fileName.match(/\.(png|jpe?g|webp)$/i)) {
        try {
          fileText = await extractImageText(buffer);
        } catch (ocrErr) {
          console.warn('Image text extraction notice:', ocrErr.message);
        }
      }
    }

    const analysis = await analyzeReportDocument({
      reportType: reportType || 'Lab Report',
      fileName: reportName || fileName || 'Uploaded report',
      rawText: fileText || '',
      buffer,
      mimeType
    });

    const user = await findUserById(req.userId);

    if (user) {
      user.reports.unshift({
        id: crypto.randomUUID(),
        title: analysis.title,
        type: reportType || 'Lab Report',
        fileName: fileName || reportName || 'health-report',
        fileUrl,
        summary: analysis.summary,
        writingStyle: analysis.writingStyle,
        parameters: analysis.parameters,
        findings: analysis.findings,
        abnormalValues: analysis.abnormalValues,
        recommendations: analysis.recommendations,
        rawText: fileText || '',
        uploadedAt: new Date().toISOString()
      });
      user.notifications.push({
        id: crypto.randomUUID(),
        message: 'Your report analysis is ready in Health History.',
        type: 'report',
        createdAt: new Date().toISOString()
      });
      await user.save();
    }

    return res.status(200).json(analysis);
  } catch (error) {
    console.error('Report controller error:', error);
    return res.status(500).json({ message: 'Error processing report analysis: ' + error.message });
  }
};

export const analyzeXray = async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ message: 'Please upload a JPG or PNG X-ray image.' });
    }
    const analysis = await analyzeXrayImage({
      fileName: req.file.originalname,
      mimeType: req.file.mimetype,
      buffer: req.file.buffer
    });
    const user = await findUserById(req.userId);
    if (user) {
      user.reports.unshift({
        id: crypto.randomUUID(),
        title: analysis.title,
        type: 'X-ray',
        fileName: req.file.originalname,
        summary: analysis.summary,
        findings: analysis.findings,
        abnormalValues: [],
        rawText: '',
        uploadedAt: new Date().toISOString()
      });
      user.notifications.push({
        id: crypto.randomUUID(),
        message: 'Your X-ray upload review is ready in Health History.',
        type: 'report',
        createdAt: new Date().toISOString()
      });
      await user.save();
    }
    return res.status(200).json(analysis);
  } catch (error) {
    console.error('X-ray controller error:', error);
    return res.status(500).json({ message: 'Error processing X-ray analysis: ' + error.message });
  }
};

export const getHistory = async (req, res) => {
  try {
    const user = await findUserById(req.userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    return res.status(200).json({ reports: user.reports, appointments: user.appointments, history: user.history });
  } catch (error) {
    console.error('History controller error:', error);
    return res.status(500).json({ message: 'Error fetching health history.' });
  }
};

export const bookAppointment = async (req, res) => {
  try {
    const { doctorId, doctorName, specialty, date, time } = req.body;
    if (!doctorId || !doctorName || !date || !time) {
      return res.status(400).json({ message: 'Doctor, date, and time are required to book an appointment.' });
    }

    const user = await findUserById(req.userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    user.appointments.unshift({
      id: crypto.randomUUID(),
      doctorId,
      doctorName,
      specialty,
      date,
      time,
      status: 'confirmed',
      createdAt: new Date().toISOString()
    });
    user.notifications.push({
      id: crypto.randomUUID(),
      message: `Appointment booked with ${doctorName} on ${date} at ${time}.`,
      type: 'appointment',
      createdAt: new Date().toISOString()
    });
    await user.save();

    return res.status(201).json({ message: 'Appointment booked successfully.', appointment: user.appointments[0] });
  } catch (error) {
    console.error('Book appointment error:', error);
    return res.status(500).json({ message: 'Error booking appointment.' });
  }
};

export const cancelAppointment = async (req, res) => {
  try {
    const appointmentId = req.params.id;
    const user = await findUserById(req.userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const appointment = typeof user.appointments.id === 'function'
      ? user.appointments.id(appointmentId)
      : user.appointments.find((item) => String(item._id || item.id) === String(appointmentId));

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found.' });
    }

    appointment.status = 'cancelled';
    await user.save();

    return res.status(200).json({ message: 'Appointment cancelled successfully.' });
  } catch (error) {
    console.error('Cancel appointment error:', error);
    return res.status(500).json({ message: 'Error cancelling appointment.' });
  }
};
