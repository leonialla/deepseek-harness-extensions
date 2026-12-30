/** Message keys owned by the shared failure presentation. */
type DictionaryKey = 'failed' | 'denied' | 'conflict' | 'invalid' | 'unavailable' | 'disconnected' | 'unconfirmed' | 'diagnostic' | 'hideDiagnostic'

/** Complete English failure dictionary. */
export const en = {
  failed: 'The operation failed. Retry, or inspect the diagnostic details.',
  denied: 'You do not have permission to perform this operation.',
  conflict: 'The saved settings changed. Reload before trying again.',
  invalid: 'The request was rejected. Check the entered values and retry.',
  unavailable: 'This capability is unavailable. Check the enabled plugins and retry.',
  disconnected: 'The connection was interrupted. Reconnect and retry.',
  unconfirmed: 'The change could not be confirmed. Reload before trying again.',
  diagnostic: 'Diagnostic details',
  hideDiagnostic: 'Hide diagnostic details',
} satisfies Record<DictionaryKey, string>

/** Complete Chinese failure dictionary. */
export const zh = {
  failed: '操作失败，请重试或查看诊断详情',
  denied: '你没有执行此操作的权限',
  conflict: '已保存的设置发生变化，请重新加载后重试',
  invalid: '请求被拒绝，请检查输入内容后重试',
  unavailable: '此能力暂不可用，请检查已启用的插件后重试',
  disconnected: '连接已中断，请重新连接后重试',
  unconfirmed: '无法确认变更是否保存，请重新加载后再操作',
  diagnostic: '诊断详情',
  hideDiagnostic: '收起诊断详情',
} satisfies Record<DictionaryKey, string>

/** Complete Japanese failure dictionary. */
export const ja = {
  failed: '操作に失敗しました。再試行するか、診断の詳細を確認してください。',
  denied: 'この操作を実行する権限がありません。',
  conflict: '保存済みの設定が変更されました。再読み込みしてから再試行してください。',
  invalid: 'リクエストが拒否されました。入力内容を確認して再試行してください。',
  unavailable: 'この機能は利用できません。有効なプラグインを確認して再試行してください。',
  disconnected: '接続が切断されました。再接続して再試行してください。',
  unconfirmed: '変更を確認できませんでした。再読み込みしてから再試行してください。',
  diagnostic: '診断の詳細',
  hideDiagnostic: '診断の詳細を閉じる',
} satisfies Record<DictionaryKey, string>

/** Complete Spanish failure dictionary. */
export const es = {
  failed: 'La operación falló. Reinténtalo o consulta los detalles de diagnóstico.',
  denied: 'No tienes permiso para realizar esta operación.',
  conflict: 'La configuración guardada cambió. Vuelve a cargarla antes de reintentarlo.',
  invalid: 'Se rechazó la solicitud. Revisa los valores introducidos y reinténtalo.',
  unavailable: 'Esta función no está disponible. Revisa los complementos habilitados y reinténtalo.',
  disconnected: 'Se interrumpió la conexión. Vuelve a conectarte y reinténtalo.',
  unconfirmed: 'No se pudo confirmar el cambio. Vuelve a cargar antes de reintentarlo.',
  diagnostic: 'Detalles de diagnóstico',
  hideDiagnostic: 'Ocultar detalles de diagnóstico',
} satisfies Record<DictionaryKey, string>

/** Complete French failure dictionary. */
export const fr = {
  failed: 'L’opération a échoué. Réessayez ou consultez les détails du diagnostic.',
  denied: 'Vous n’avez pas l’autorisation d’effectuer cette opération.',
  conflict: 'Les paramètres enregistrés ont changé. Rechargez-les avant de réessayer.',
  invalid: 'La demande a été refusée. Vérifiez les valeurs saisies et réessayez.',
  unavailable: 'Cette fonctionnalité est indisponible. Vérifiez les extensions activées et réessayez.',
  disconnected: 'La connexion a été interrompue. Reconnectez-vous et réessayez.',
  unconfirmed: 'La modification n’a pas pu être confirmée. Rechargez avant de réessayer.',
  diagnostic: 'Détails du diagnostic',
  hideDiagnostic: 'Masquer les détails du diagnostic',
} satisfies Record<DictionaryKey, string>

/** Complete German failure dictionary. */
export const de = {
  failed: 'Der Vorgang ist fehlgeschlagen. Versuche es erneut oder prüfe die Diagnosedetails.',
  denied: 'Du hast keine Berechtigung für diesen Vorgang.',
  conflict: 'Die gespeicherten Einstellungen wurden geändert. Lade sie vor einem erneuten Versuch neu.',
  invalid: 'Die Anfrage wurde abgelehnt. Prüfe die Eingaben und versuche es erneut.',
  unavailable: 'Diese Funktion ist nicht verfügbar. Prüfe die aktivierten Erweiterungen und versuche es erneut.',
  disconnected: 'Die Verbindung wurde unterbrochen. Verbinde dich erneut und wiederhole den Vorgang.',
  unconfirmed: 'Die Änderung konnte nicht bestätigt werden. Lade die Ansicht vor einem erneuten Versuch neu.',
  diagnostic: 'Diagnosedetails',
  hideDiagnostic: 'Diagnosedetails ausblenden',
} satisfies Record<DictionaryKey, string>

/** Complete Russian failure dictionary. */
export const ru = {
  failed: 'Операция не выполнена. Повторите попытку или откройте сведения о диагностике.',
  denied: 'У вас нет разрешения на выполнение этой операции.',
  conflict: 'Сохранённые настройки изменились. Перезагрузите их перед повторной попыткой.',
  invalid: 'Запрос отклонён. Проверьте введённые значения и повторите попытку.',
  unavailable: 'Эта функция недоступна. Проверьте включённые расширения и повторите попытку.',
  disconnected: 'Соединение прервано. Подключитесь снова и повторите попытку.',
  unconfirmed: 'Не удалось подтвердить изменение. Перезагрузите страницу перед повторной попыткой.',
  diagnostic: 'Сведения о диагностике',
  hideDiagnostic: 'Скрыть сведения о диагностике',
} satisfies Record<DictionaryKey, string>

/** Complete Portuguese failure dictionary. */
export const pt = {
  failed: 'A operação falhou. Tente novamente ou consulte os detalhes de diagnóstico.',
  denied: 'Você não tem permissão para realizar esta operação.',
  conflict: 'As configurações salvas mudaram. Recarregue antes de tentar novamente.',
  invalid: 'A solicitação foi recusada. Verifique os valores inseridos e tente novamente.',
  unavailable: 'Este recurso está indisponível. Verifique as extensões ativadas e tente novamente.',
  disconnected: 'A conexão foi interrompida. Reconecte e tente novamente.',
  unconfirmed: 'Não foi possível confirmar a alteração. Recarregue antes de tentar novamente.',
  diagnostic: 'Detalhes de diagnóstico',
  hideDiagnostic: 'Ocultar detalhes de diagnóstico',
} satisfies Record<DictionaryKey, string>
