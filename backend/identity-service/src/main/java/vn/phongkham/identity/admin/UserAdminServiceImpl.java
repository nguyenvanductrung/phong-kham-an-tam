package vn.phongkham.identity.admin;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import vn.phongkham.identity.persistence.UserAdminDao;
import vn.phongkham.identity.persistence.UserAdminDao.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.phongkham.common.ApiException;
import vn.phongkham.common.RolePolicy;
import java.util.List;
import java.util.Set;
import java.util.HashSet;
import java.util.UUID;

@Service
public class UserAdminServiceImpl implements UserAdminService {
    private static final Set<String> ALL_ROLES=Set.of("SUPER_ADMIN","CLINIC_MANAGER","DOCTOR","RECEPTIONIST","ASSISTANT","PATIENT");
    private static final Set<String> MANAGER_ROLES=Set.of("CLINIC_MANAGER","DOCTOR","RECEPTIONIST","ASSISTANT","PATIENT");
    private final UserAdminDao dao;
    private final PasswordEncoder passwords;
    public UserAdminServiceImpl(UserAdminDao dao,PasswordEncoder passwords){this.dao=dao;this.passwords=passwords;}

    public List<UserAdminModels.UserResponse> search(String query){
        String q=query==null?"":query.trim();
        return dao.searchUsers(q, "%"+q+"%", "%"+q+"%");
    }
    public UserAdminModels.UserResponse get(UUID id){return find(id);}

    @Transactional
    public UserAdminModels.UserResponse create(UserAdminModels.CreateUserRequest request,UUID actor,Set<String> actorRoles,String trace){
        validateRoles(request.roles(),actorRoles);
        UUID id=UUID.randomUUID();
        try { dao.insertUser(id, request.email().trim().toLowerCase(java.util.Locale.ROOT), passwords.encode(request.password()), request.fullName().trim()); }
        catch(DuplicateKeyException ex){throw new ApiException(HttpStatus.CONFLICT,"EMAIL_IN_USE","Email này đã được sử dụng.");}
        for(String role:request.roles().stream().distinct().sorted().toList())dao.insertUserRole(id, role, actor);
        audit(actor,actorRoles,"USER_CREATED",id,trace);
        return find(id);
    }

    @Transactional
    public UserAdminModels.UserResponse updateRoles(UUID id,UserAdminModels.RolesRequest request,UUID actor,Set<String> actorRoles,String trace){
        var current=findForUpdate(id);
        var roles=request.roles().stream().distinct().sorted().toList();
        validateRoles(roles,actorRoles);
        if(!RolePolicy.isValid(current.roles()))throw new ApiException(HttpStatus.CONFLICT,"ACCOUNT_REQUIRES_REMEDIATION","Tài khoản đang có dữ liệu vai trò cũ không hợp lệ; cần xử lý bằng quy trình tách tài khoản.");
        if(RolePolicy.isPatientAccount(current.roles())!=RolePolicy.isPatientAccount(roles))throw new ApiException(HttpStatus.CONFLICT,"ACCOUNT_GROUP_CHANGE_REQUIRES_NEW_ACCOUNT","Không thể chuyển nhóm bệnh nhân/nhân viên bằng sửa vai trò. Hãy tạo tài khoản riêng.");
        if(!actorRoles.contains("SUPER_ADMIN") && current.roles().contains("SUPER_ADMIN"))throw forbidden();
        if(current.roles().contains("SUPER_ADMIN")&&!roles.contains("SUPER_ADMIN"))requireAnotherActiveSuperAdmin(id);
        dao.deleteUserRoles(id);
        for(String role:roles)dao.insertReplacementRole(id, role, actor);
        audit(actor,actorRoles,"USER_ROLES_UPDATED",id,trace);
        return find(id);
    }

    @Transactional
    public UserAdminModels.UserResponse remediateMixedPatientRoles(UUID id,UserAdminModels.PatientRoleRemediationRequest request,UUID actor,Set<String> actorRoles,String trace){
        if(!actorRoles.contains("SUPER_ADMIN"))throw forbidden();
        var current=findForUpdate(id);
        var expected=new HashSet<>(request.expectedRoles());
        var staff=new HashSet<>(request.staffRoles());
        if(expected.size()!=request.expectedRoles().size()||staff.size()!=request.staffRoles().size()
                ||!expected.contains("PATIENT")||expected.stream().noneMatch(RolePolicy.STAFF_ROLES::contains)
                ||expected.stream().anyMatch(role->!RolePolicy.ALL_ROLES.contains(role))
                ||staff.isEmpty()||staff.stream().anyMatch(role->!RolePolicy.STAFF_ROLES.contains(role)))
            throw new ApiException(HttpStatus.BAD_REQUEST,"INVALID_PATIENT_ROLE_REMEDIATION","Mapping vai trò xử lý không hợp lệ.");
        var currentRoles=new HashSet<>(current.roles());
        if(currentRoles.equals(staff))return current;
        if(!currentRoles.equals(expected)||RolePolicy.isValid(current.roles())||!currentRoles.contains("PATIENT"))
            throw new ApiException(HttpStatus.CONFLICT,"ACCOUNT_ROLES_CHANGED","Vai trò tài khoản đã thay đổi; hãy chạy lại preflight trước khi tiếp tục.");
        var derivedStaff=new HashSet<>(currentRoles);derivedStaff.remove("PATIENT");
        if(!derivedStaff.equals(staff)||!RolePolicy.isValid(staff))
            throw new ApiException(HttpStatus.BAD_REQUEST,"INVALID_PATIENT_ROLE_REMEDIATION","Chỉ được loại bỏ PATIENT khỏi đúng tập vai trò nhân viên đã xác nhận.");
        dao.deleteUserRoles(id);
        staff.stream().sorted().forEach(role->dao.insertReplacementRole(id,role,actor));
        dao.revokeUserTokens(id);
        audit(actor,actorRoles,"MIXED_PATIENT_ACCOUNT_REMEDIATED",id,trace,
                "{\"previousRoles\":\""+String.join(",",expected.stream().sorted().toList())+"\",\"roles\":\""+String.join(",",staff.stream().sorted().toList())+"\"}");
        return find(id);
    }

    @Transactional
    public UserAdminModels.UserResponse updateStatus(UUID id,UserAdminModels.StatusRequest request,UUID actor,Set<String> actorRoles,String trace){
        String next=request.status().trim().toUpperCase(java.util.Locale.ROOT);
        if(!Set.of("ACTIVE","SUSPENDED","DISABLED").contains(next))throw new ApiException(HttpStatus.BAD_REQUEST,"INVALID_USER_STATUS","Trạng thái tài khoản không hợp lệ.");
        var current=findForUpdate(id);
        if(current.roles().contains("SUPER_ADMIN")&&!actorRoles.contains("SUPER_ADMIN"))throw forbidden();
        if(current.roles().contains("SUPER_ADMIN")&&!next.equals("ACTIVE"))requireAnotherActiveSuperAdmin(id);
        dao.updateUserStatus(next, id);
        if(!next.equals("ACTIVE"))dao.revokeUserTokens(id);
        audit(actor,actorRoles,"USER_STATUS_"+next,id,trace);
        return find(id);
    }

    private UserAdminModels.UserResponse findForUpdate(UUID id){
        dao.lockUser(id).stream().findFirst().orElseThrow(this::notFound);
        return find(id);
    }
    private UserAdminModels.UserResponse find(UUID id){return searchById(id);}
    private UserAdminModels.UserResponse searchById(UUID id){
        return dao.findUser(id).stream().findFirst().orElseThrow(this::notFound);
    }
    private void validateRoles(List<String> roles,Set<String> actorRoles){
        Set<String> allowed=actorRoles.contains("SUPER_ADMIN")?ALL_ROLES:MANAGER_ROLES;
        var requested=new HashSet<>(roles);
        if(roles.size()!=requested.size())throw new ApiException(HttpStatus.BAD_REQUEST,"INVALID_ROLE_ASSIGNMENT","Vai trò bị lặp; hãy chọn mỗi vai trò một lần.");
        if(requested.isEmpty()||requested.stream().anyMatch(role->!ALL_ROLES.contains(role)||!allowed.contains(role)))throw new ApiException(HttpStatus.BAD_REQUEST,"INVALID_ROLE_ASSIGNMENT","Vai trò được chọn không hợp lệ hoặc vượt quyền quản lý.");
        if(!RolePolicy.isValid(requested))throw new ApiException(HttpStatus.BAD_REQUEST,"INCOMPATIBLE_ROLE_COMBINATION","Tài khoản chỉ được có PATIENT hoặc một hay nhiều vai trò nhân viên.");
    }
    private void requireAnotherActiveSuperAdmin(UUID target){
        int count=dao.countOtherActiveSuperAdmins(target);
        if(count==0)throw new ApiException(HttpStatus.CONFLICT,"LAST_SUPER_ADMIN","Không thể vô hiệu hóa hoặc gỡ vai trò của quản trị viên SUPER_ADMIN hoạt động cuối cùng.");
    }
    private void audit(UUID actor,Set<String> roles,String action,UUID target,String trace){
        dao.insertAudit(actor, roles.toString(), action, target, trace, "{}");
    }
    private void audit(UUID actor,Set<String> roles,String action,UUID target,String trace,String metadata){
        dao.insertAudit(actor, roles.toString(), action, target, trace, metadata);
    }
    private ApiException notFound(){return new ApiException(HttpStatus.NOT_FOUND,"USER_NOT_FOUND","Không tìm thấy tài khoản.");}
    private ApiException forbidden(){return new ApiException(HttpStatus.FORBIDDEN,"FORBIDDEN","Bạn không có quyền quản lý tài khoản này.");}
}
